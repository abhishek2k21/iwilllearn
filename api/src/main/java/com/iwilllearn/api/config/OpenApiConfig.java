package com.iwilllearn.api.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * OpenAPI / Swagger UI metadata. Requires springdoc-openapi-starter-webmvc-ui.
 * NOTE: /swagger-ui and /v3/api-docs exposure is decided by the security
 * config (permit in dev, restrict in prod). Actuator endpoints are likewise
 * secured there - this class only documents the API.
 */
@Configuration
public class OpenApiConfig {

    private static final String BEARER_SCHEME = "bearerAuth";

    @Bean
    public OpenAPI iwilllearnOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("iwilllearn API")
                        .version("v1")
                        .description("Progress, bookmarks and quiz attempts for iwilllearn. "
                                + "All /api/v1 endpoints need a Bearer JWT except auth endpoints."))
                .components(new Components().addSecuritySchemes(BEARER_SCHEME,
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList(BEARER_SCHEME));
    }
}
