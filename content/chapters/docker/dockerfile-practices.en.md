---
title: "Dockerfile Practices"
slug: dockerfile-practices
section: docker
description: "A Dockerfile builds an image: a pinned FROM, COPY, a non-root USER, and an exec-form ENTRYPOINT."
tags: ["docker", "dockerfile", "build"]
code: none
template: concept
interview:
  prompt: "Your Java service image rebuilt overnight and now fails in production, and the container ignores SIGTERM during deploys. In 90 seconds, walk me through the Dockerfile you would ship and why each line is there."
  junior: "I would use FROM openjdk latest, copy the jar, and run java -jar app.jar in CMD. Latest gives newest fixes, and it works on my machine, so the image should be fine."
  senior: "I pin the base, ideally by digest, use a JRE not a full JDK to cut size and attack surface, and order COPY so dependency layers stay cached. I switch to a non-root USER after setup, keep secrets out of layers via .dockerignore and build secrets, and use exec-form ENTRYPOINT so Java is PID 1 and receives SIGTERM directly instead of a shell swallowing it; then I verify with a stop test that shutdown finishes inside the grace period, say 10 seconds."
---

## Why it matters

Without a Dockerfile, an image lives only on one laptop and nobody else on the team can reproduce it. In interviews, you will be asked about pinning `FROM`, running as a non-root `USER`, and using the exec form. Where you'll see this in a real job is during code review, where reviewers check three things: whether the base uses `latest`, whether the process runs as root, and whether the start command uses shell form. Keep in mind that a successful build only creates an image; it does not mean a container is running. This chapter covers the everyday structure of a Dockerfile, from the pinned base image to the start command.

## Definition

Start with an analogy: a good recipe card names the exact ingredient and lists every step in order, so anyone can make the same dish. A Dockerfile is that recipe card. Writing `latest` means "any flour will do" — the dish comes out different each time.

A Dockerfile is a plain-text file that `docker build` reads to assemble an image, where each instruction adds a step. The English term is Dockerfile. `FROM` selects the base image, and a build cannot start without it because every other instruction runs on top of that base. `COPY` pulls files from the build context, `RUN` executes a build-time command to create a layer, `USER` sets the runtime user, and `ENTRYPOINT` or `CMD` defines the startup command.

For example, `FROM eclipse-temurin:21-jre` picks a Java 21 runtime rather than the full compiler. The Dockerfile produces an image, and you create the running container separately with `docker run`.

## How it works

### FROM, the context, and COPY

`eclipse-temurin:21-jre` is a Java 21 runtime image. The full JDK includes the compiler and extra utilities that a production image rarely needs, since `javac` inflates the image size and leaves behind tools that help attackers. Using `latest` is risky because the underlying base can change between today and tomorrow without any edit to your code. While `21-jre` is still a tag that can move, its intent is explicit; a digest gives the tightest pin in production, and a pinned tag is enough for this lesson. Until you have tested a smaller base, stick with Debian-based Temurin.

The trailing dot in `docker build -t demo-api:1 .` is the build context—the current directory. Docker sends a snapshot of that folder to the builder, so files outside the context cannot be copied, and host absolute paths like `/home/dev` would tie the image to a single machine. A `.dockerignore` file keeps that context small by excluding `.git`, old jars, and `.env` (which could otherwise leak secrets into layers or build logs). Just be careful not to ignore `app.jar` if `COPY` needs it, because a "no such file" error usually points to a wrong context path or an overly broad ignore rule.

`COPY app.jar app.jar` copies the file from the context into `WORKDIR`. While `ADD` can also fetch URLs or auto-extract tarballs, use `COPY` for everyday work so there are no surprise extractions. Setting `WORKDIR /app` keeps subsequent instructions inside that directory, avoiding error-prone absolute paths. `RUN` executes at build time rather than container startup, and each `RUN` creates a new layer—so chain package installation and cleanup in a single `RUN` with `&&`, because deleting files in a later `RUN` never removes the bytes from the earlier layer (as covered in the Layers and Cache chapter). Put the least-frequently changing instructions first.

`ENV APP_MODE=demo` sets a default environment variable in the image that `docker run -e` can override later. Never put a password in `ENV`, because `docker history` exposes it and CI build logs can be archived; use a placeholder like `demo` in examples and pass real tokens at runtime.

### The order of USER

If you omit `USER`, the container process starts as root. Even though container root differs from host root when user namespaces are enabled, in many default setups container root still carries significant privileges on the host. The safe rule is to create a dedicated app user with `useradd --uid 10001 appuser`, using a named user so tools that resolve usernames from UIDs do not fail, and run `chown` on `/app` so that non-root user can read the jar.

Every `RUN` executes as root until a `USER` instruction appears above it, so place `COPY` and `chown` first, then `USER`, and finally `ENTRYPOINT`. Any `RUN` placed after `USER` runs as that unprivileged user, which can cause package installs to fail. Also note that binding privileged ports like `80` or `443` often requires root, so configure your app to listen on `8080` instead of copying nginx's root default. The sample UID `10001` is just a demo value, not a special system ID.

`EXPOSE 8080` is documentation metadata only and does not open any port on the host—publishing happens at runtime via `docker run -p`. A successful build produces an image, and the container starts only when you run `docker run --rm -p 8080:8080 demo-api:1`. Since this sample repository does not include a prebuilt jar, a real build will fail at `COPY` until you supply `app.jar`.

### Why the exec form keeps the signal

`ENTRYPOINT ["java", "-jar", "app.jar"]` uses the exec form, which launches Java directly as PID 1 so `SIGTERM` from `docker stop` goes straight to the app. In contrast, the shell form `ENTRYPOINT java -jar app.jar` makes the shell PID 1 with Java as its child; if that shell does not forward signals, `docker stop` waits about 10 seconds and sends `SIGKILL`, killing the app without a clean shutdown. Always use a JSON array for `ENTRYPOINT` and `CMD`, where `ENTRYPOINT` is the fixed executable and `CMD` provides default arguments that `docker run` can override.

Unlike `nginx`—which must be configured to stay in the foreground so the container does not exit—`java -jar` already runs in the foreground. Send logs to stdout rather than a container file so `docker logs` can capture them without needing a volume. Finally, commit your Dockerfile to Git, never the built image tar from `docker save`, which cannot show meaningful diffs.

### ARG, ENV, and build secrets

`ARG` is a build-time value, such as `ARG VERSION=1` passed with `--build-arg VERSION=2`. It is not present when the container runs, but its value can still appear in image history, so a password passed as `ARG` is a leak, not a secret. `ENV` stays in the image and is visible in `docker inspect` and history. For a token needed only during the build, use a BuildKit secret mount, `RUN --mount=type=secret,id=maven_token ...`, which exposes the secret to that one `RUN` without writing it into a layer. Runtime secrets belong in `docker run -e` or your platform's secret store, never in `ARG` or `ENV`.

PID 1 has a second job: reaping zombie child processes. Java as PID 1 handles `SIGTERM` through shutdown hooks, but if your app spawns child processes that outlive their parent, run with `docker run --init` (or add `tini` as the entrypoint) so a tiny init forwards signals and reaps zombies. A `HEALTHCHECK` line, such as `HEALTHCHECK CMD curl -f http://localhost:8080/health || exit 1`, lets Docker mark the container `healthy` or `unhealthy`; it only reports status, it does not restart anything by itself.

| | Shell form | Exec form |
| --- | --- | --- |
| What it is | A command string, with a shell in the middle | A JSON array, and the app starts directly |
| Syntax | `ENTRYPOINT java -jar app.jar` | `ENTRYPOINT ["java", "-jar", "app.jar"]` |
| When to use | You truly need shell features, such as a pipe | You want the app to be PID 1 |
| Speed or memory | An extra shell process | One process, and the signal goes straight through |
| Common pitfall | `SIGTERM` may never reach the child, then `SIGKILL` | A missing comma or quote in the JSON |

Pick the exec form when the app should receive the stop signal, because the shell in the middle can swallow it and the process does not exit cleanly.

## Example

This is a one-stage image. You must supply `app.jar` yourself, or `COPY` fails. UID `10001` is a demo. There is no secret in this file.

```dockerfile Dockerfile
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY app.jar app.jar
RUN useradd --uid 10001 --create-home --shell /usr/sbin/nologin appuser && chown -R appuser:appuser /app
USER appuser
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
```

The dot is the context. `-t` sets the name.

```bash build-api.sh
docker build -t demo-api:1 .
```

The output below is a sample.

```output
Successfully tagged demo-api:1
```

The tag line means the image received a name. A container does not start from that line. This page does not run the build.

Try it yourself. Why do you not put `USER` before `useradd`, and how does the shell form spoil a stop?

:::answer
After `USER`, `RUN` runs as that user, so `useradd` can fail. Create the user and `chown` as root first. The shell form makes the shell PID 1. If `SIGTERM` does not reach the app, stop later sends `SIGKILL`.
:::

## Common mistakes

- Leaving `FROM latest`. Today's base and tomorrow's base can differ, with no change in your code.
- Writing `USER` before the install. Later `RUN` lines run as non-root and a package can fail.
- Starting the app with the shell form. The stop signal does not reach the child, and the process dies on `SIGKILL`.
- Leaving `.env` in the context. A secret can land in a layer or in the build log. `.dockerignore` keeps it out.
- Treating a successful build as a running container. `EXPOSE` does not publish a port. `docker run -p` is a separate step.

## Summary

- **FROM.** It chooses the base. Pin the tag. Keep a JRE in the final image, not the compiler.
- **Context.** `docker build` sends only a snapshot of the folder. `.dockerignore` keeps `.git` and `.env` out.
- **USER.** The non-root user comes after `chown`. The app listens on `8080`, because `80` often wants root.
- **Exec form.** A JSON array makes the app PID 1, so `SIGTERM` reaches it directly.
- **Build.** It makes an image. The container comes from `docker run`. `EXPOSE` does not publish.

The next chapter, Layers and Cache, covers layer order and `CACHED`.

## Practice

1. Why does `COPY` refuse a file outside the context?

:::answer
`docker build` sends only a snapshot of the context folder, usually the dot at the end of the command. `COPY` reads only inside it. `.dockerignore` keeps `.git` and `.env` out so the context stays small and a secret does not sneak in. Do not ignore the jar you need to `COPY`. `no such file` is often that mistake. A host absolute path ties the image to one machine.
:::

2. Why can the browser stay empty after a successful build?

:::answer
The build makes an image. The container comes from `docker run`. `EXPOSE 8080` is only a document. The host port opens with `-p`. Without `-p` the laptop port does not open. The sample has no `app.jar` until you add the file, so `COPY` can fail too. A tag line means a name was set, not that a process started.
:::

## Interview Q&A

:::qa
What does each Dockerfile instruction do?
---
`FROM` chooses the base. `WORKDIR` sets the folder. `COPY` brings a file from the context. `RUN` is a build-time command. `ENV` is a default variable, not a secret. `EXPOSE` is a document, not a publish. `USER` is the runtime user. `ENTRYPOINT` or `CMD` is the start command.

Without `FROM` there is no build. After the build, `docker run` is separate. The image is made from the file. The container is the instance.
:::

:::qa
Why not run the app as root?
---
The default `USER` is root. In many setups container root is still strong on the host. Create a separate uid, `chown`, then write `USER`. After `USER`, `RUN` runs as that user, so install first.

Port `8080` can be listened on without root. Port `80` often wants root, so do not copy the nginx default onto every app. The sample uid `10001` is a demo.
:::

:::qa
What does the exec form save?
---
A JSON array makes the app PID 1. The `SIGTERM` from `docker stop` reaches the app directly. The shell form makes `sh` PID 1. If the signal does not reach the child, stop later sends `SIGKILL` and the app does not exit cleanly.

`ENTRYPOINT` is the fixed command. `CMD` is the default args, which the end of run can override. Java `-jar` is already foreground.
:::

:::qa
Where does a secret leak in a Dockerfile?
---
If `COPY` pulls `.env` into the context, a layer keeps it. An echo inside `RUN` also stays in a layer, even if a later line deletes the file. `ENV` can show up in `docker history`. The build log can be saved.

`.dockerignore` is the first stop. Runtime `-e` is the second. A demo value should be only the word `demo`. Do not write a token in the file.
:::
