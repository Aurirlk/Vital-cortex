import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AppointmentPanel } from "../pages/AppointmentPanel";
import { action, control, SignedIn } from "../pages/FeatureControls";
import { FollowupPage as FollowupView } from "../pages/FollowupPage";
import { useHealthData } from "../context/HealthDataContext";
import { healthApi } from "../services/healthApi";

export const FollowupPage: React.FC = () => {
  const [params] = useSearchParams();
  const appointments = params.get("tab") === "appointments";
  return <div className="space-y-4">
    <nav className="flex gap-2" aria-label="随访计划">
      <Link className={appointments ? control : action} aria-current={appointments ? undefined : "page"} to="/followup">随访任务</Link>
      <Link className={appointments ? action : control} aria-current={appointments ? "page" : undefined} to="/followup?tab=appointments">复诊日程</Link>
    </nav>
    {appointments ? <SignedIn><AppointmentPanel /></SignedIn> : <FollowupTasks />}
  </div>;
};

const FollowupTasks: React.FC = () => {
  const { tasks, checkin } = useHealthData();

  if (tasks.status === "loading") {
    return (
      <div className="space-y-4">
        <div className="ph-skeleton h-16 w-full rounded-2xl" />
        <div className="ph-skeleton h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (tasks.status === "error") {
    return (
      <div className="clinical-card p-10 text-center">
        <p className="text-sm font-medium text-slate-700">随访任务暂时加载不出来</p>
        <p className="mt-1 text-xs text-slate-400">{tasks.error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 rounded-full bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-sky-700"
        >
          重试
        </button>
      </div>
    );
  }

  return (
    <>
      {tasks.status === "mock" && (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          当前展示的是演示数据（真实随访接口不可用：{tasks.error}）
        </div>
      )}
      <FollowupView
        tasks={tasks.data}
        onCheckin={checkin}
        onLoadRecords={(taskId) => healthApi.getTaskRecords(taskId)}
      />
    </>
  );
};
