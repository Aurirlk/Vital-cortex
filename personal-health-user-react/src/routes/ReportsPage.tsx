import React from "react";
import { ReportsPage as ReportsView } from "../pages/ReportsPage";
import { useHealthData } from "../context/HealthDataContext";
import { healthApi } from "../services/healthApi";

export const ReportsPage: React.FC = () => {
  const { reports } = useHealthData();

  if (reports.status === "loading") {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="ph-skeleton h-80 w-full rounded-2xl lg:col-span-1" />
        <div className="ph-skeleton h-80 w-full rounded-2xl lg:col-span-2" />
      </div>
    );
  }

  return (
    <>
      {reports.status === "mock" && (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          下方报告为演示数据（后端没有报告列表接口），请勿作为真实检验结果。
        </div>
      )}
      <ReportsView
        reports={reports.data}
        onParsePdf={(file) => healthApi.parsePdf(file)}
        pdfUrl={healthApi.healthPdfUrl()}
      />
    </>
  );
};
