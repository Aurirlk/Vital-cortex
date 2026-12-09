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
      <p className="mb-4 rounded-2xl bg-sky-50 px-4 py-3 text-sm text-slate-700">
        支持上传解析和下载健康档案，历史解析记录暂不保存。
      </p>
      <ReportsView
        reports={reports.data}
        onParsePdf={(file) => healthApi.parsePdf(file)}
        pdfUrl={healthApi.healthPdfUrl()}
      />
    </>
  );
};
