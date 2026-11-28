import { request } from "@umijs/max";

import type { LookupIPRegionResponse, ReadIPLibraryStatisticsResponse } from "@/pb/service_ip_library_pb";

export async function lookupIPRegion(ip: string) {
  return request<LookupIPRegionResponse>("/api/ip-library/lookup", {
    method: "POST",
    data: { ip },
  });
}

export async function readIPLibraryStatistics() {
  return request<ReadIPLibraryStatisticsResponse>("/api/ip-library/statistics");
}
