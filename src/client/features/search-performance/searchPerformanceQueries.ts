import { queryOptions } from "@tanstack/react-query";
import type { z } from "zod";
import {
  getSearchPerformanceChanges,
  getSearchPerformanceDetail,
  getSearchPerformanceReport,
  getSearchPerformanceTable,
} from "@/serverFunctions/searchPerformance";
import type {
  searchPerformanceInputSchema,
  SearchPerformanceDateRange,
  SearchPerformanceTableDimension,
} from "@/types/schemas/search-performance";

export type FilterInput = Omit<
  z.infer<typeof searchPerformanceInputSchema>,
  "projectId"
>;

export function reportQueryOptions(
  projectId: string,
  filterInput: FilterInput,
) {
  return queryOptions({
    queryKey: ["searchPerformance", projectId, filterInput],
    queryFn: () =>
      getSearchPerformanceReport({ data: { projectId, ...filterInput } }),
  });
}

export function dashboardGscReportOptions(
  projectId: string,
  siteUrl: string | null,
  dateRange: SearchPerformanceDateRange = "last_28_days",
) {
  return queryOptions({
    queryKey: ["dashboardGscReport", projectId, siteUrl, dateRange],
    queryFn: () =>
      getSearchPerformanceReport({ data: { projectId, dateRange } }),
    staleTime: 10 * 60_000,
  });
}

// Shared by the live table and prefetch so the query key and request agree.
export function tableQueryOptions(
  projectId: string,
  dimension: SearchPerformanceTableDimension,
  page: number,
  pageSize: number,
  filterInput: FilterInput,
) {
  return queryOptions({
    queryKey: [
      "searchPerformanceTable",
      projectId,
      dimension,
      page,
      pageSize,
      filterInput,
    ],
    queryFn: () =>
      getSearchPerformanceTable({
        data: { projectId, dimension, page, pageSize, ...filterInput },
      }),
  });
}

export function changesQueryOptions(
  projectId: string,
  dimension: SearchPerformanceTableDimension,
  filterInput: FilterInput,
) {
  return queryOptions({
    queryKey: ["searchPerformanceChanges", projectId, dimension, filterInput],
    queryFn: () =>
      getSearchPerformanceChanges({
        data: { projectId, dimension, ...filterInput },
      }),
  });
}

/** One query or page, opened from a row. */
export type DetailSelection = {
  dimension: SearchPerformanceTableDimension;
  key: string;
};

export function detailQueryOptions(
  projectId: string,
  selection: DetailSelection,
  filterInput: FilterInput,
) {
  return queryOptions({
    queryKey: ["searchPerformanceDetail", projectId, selection, filterInput],
    queryFn: () =>
      getSearchPerformanceDetail({
        data: { projectId, ...selection, ...filterInput },
      }),
  });
}
