package com.iwilllearn.api.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CodeRunRequest(
        @NotBlank(message = "code must not be blank")
        @Size(max = 32_768, message = "code must be at most 32768 characters")
        String code,

        @Size(max = 16_384, message = "stdin must be at most 16384 characters")
        String stdin
) {
}
