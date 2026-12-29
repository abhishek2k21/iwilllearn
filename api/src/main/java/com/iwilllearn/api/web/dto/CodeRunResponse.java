package com.iwilllearn.api.web.dto;

public record CodeRunResponse(
        String stdout,
        String stderr,
        int exitCode
) {
    public CodeRunResponse {
        stdout = stdout == null ? "" : stdout;
        stderr = stderr == null ? "" : stderr;
    }
}
