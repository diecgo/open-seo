import { beforeEach, expect, it, vi } from "vitest";
import type { z } from "zod";
import { saveWeeklyReviewDraft } from "./reports";

const { saveReport, getReportTemplate } = vi.hoisted(() => ({
  saveReport:
    vi.fn<
      (params: {
        projectId: string;
        html: string;
      }) => Promise<{ reportId: string }>
    >(),
  getReportTemplate: vi.fn(),
}));
vi.mock("@/server/auth/repositories/AuthRepository", () => ({
  AuthRepository: {},
}));
vi.mock("@/server/features/reports/services/ReportService", () => ({
  ReportService: { saveReport },
}));
vi.mock("@/server/features/reports/services/ReportTemplateService", () => ({
  ReportTemplateService: { getReportTemplate },
}));
vi.mock("@/serverFunctions/middleware", () => ({ requireProjectContext: [] }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    middleware: () => ({
      validator: (schema: z.ZodType) => ({
        handler:
          (handler: (input: { data: unknown; context: object }) => unknown) =>
          ({ data }: { data: unknown }) =>
            handler({
              data: schema.parse(data),
              context: {
                projectId: "authorized",
                userId: "user",
                organizationId: "organization",
              },
            }),
      }),
    }),
  }),
}));

beforeEach(() => {
  saveReport.mockResolvedValue({ reportId: "review" });
});

it("saves query text as escaped HTML within the authorized project", async () => {
  await expect(
    saveWeeklyReviewDraft({
      data: {
        projectId: "authorized",
        title: "Revisión <2026>",
        body: "Consulta <script> & página",
      },
    }),
  ).resolves.toEqual({ ok: true, reportId: "review" });
  const saved = saveReport.mock.calls[0]?.[0];
  expect(saved?.projectId).toBe("authorized");
  expect(saved?.html).toContain("Consulta &lt;script&gt; &amp; página");
  expect(saved?.html).toContain("Revisión &lt;2026&gt;");
});

it("refuses a template outside the authorized project before saving", async () => {
  getReportTemplate.mockRejectedValueOnce(new Error("Template not found"));
  await expect(
    saveWeeklyReviewDraft({
      data: {
        projectId: "authorized",
        title: "Revisión",
        body: "Consulta",
        templateId: "other-project-template",
      },
    }),
  ).rejects.toThrow("Template not found");
  expect(getReportTemplate).toHaveBeenCalledWith(
    "authorized",
    "other-project-template",
  );
  expect(saveReport).not.toHaveBeenCalled();
});
