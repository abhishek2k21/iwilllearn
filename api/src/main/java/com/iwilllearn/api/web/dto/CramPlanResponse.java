package com.iwilllearn.api.web.dto;

import java.util.List;

public record CramPlanResponse(
        String source,
        int targetMinutes,
        int totalMinutes,
        List<CramItemResponse> items
) {
}
