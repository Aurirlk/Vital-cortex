import React from "react";
import { Link } from "react-router-dom";
import { OverviewPage as OverviewView } from "../pages/OverviewPage";
import { useHealthData } from "../context/HealthDataContext";
import { useNavigateTab } from "../router";

export const OverviewPage: React.FC = () => {
  const { vitals, tasks, reports, me } = useHealthData();
  const onNavigate = useNavigateTab();

  if (vitals.status === "loading" && tasks.status === "loading") {
    return (
      <div className="space-y-4">
        <div className="ph-skeleton h-44 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ph-skeleton h-32 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const mocked = [vitals, tasks, reports].filter((s) => s.status === "mock");

  return (
    <>
      {mocked.length > 0 && (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          部分区块当前展示的是演示数据（真实接口不可用），请勿据此判断健康状况。
        </div>
      )}
      <OverviewView
        vitals={vitals.data}
        tasks={tasks.data}
        reports={reports.data}
        patientName={me.data?.userName ?? ""}
        onNavigate={onNavigate}
      />
      <Link to="/quiz" className="mt-4 block rounded-2xl border bg-white p-4 font-medium text-sky-800">健康测评</Link>
    </>
  );
};
