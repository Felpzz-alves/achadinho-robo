import { queryOptions } from "@tanstack/react-query";
import { campaignData } from "./campaigns.functions";
export const campaignQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["campaign-area", userId],
    queryFn: () => campaignData(),
    staleTime: 15000,
  });
