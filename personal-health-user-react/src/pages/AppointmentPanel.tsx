import { useCallback, useState } from "react";
import type { DoctorSchedule } from "../services/apiContract";
import { healthApi } from "../services/healthApi";
import { action, card, control, Feedback, useLoad } from "./FeatureControls";

const slots: Record<string, string> = { morning: "上午", afternoon: "下午", evening: "晚上" };
const appointmentStatus = ["待确认", "已确认", "已完成", "已取消", "已过期"];
export const hasAvailability = (slot: DoctorSchedule) => slot.status === 1 && slot.bookedCount < slot.maxPatients;

export function AppointmentPanel() {
  const [department, setDepartment] = useState(0);
  const [doctor, setDoctor] = useState(0);
  const [date, setDate] = useState("");
  const [schedule, setSchedule] = useState(0);
  const [symptoms, setSymptoms] = useState("");
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const departments = useLoad(healthApi.getDepartments);
  const loadDoctors = useCallback(() => department ? healthApi.getDoctors(department) : Promise.resolve([]), [department]);
  const doctors = useLoad(loadDoctors);
  const loadSchedules = useCallback(() => doctor && date ? healthApi.getSchedules(doctor, date) : Promise.resolve([]), [doctor, date, revision]);
  const schedules = useLoad(loadSchedules);
  const loadAppointments = useCallback(() => healthApi.getMyAppointments(page === 1 ? undefined : { current: page, size: 10 }), [page, revision]);
  const appointments = useLoad(loadAppointments);
  const selected = schedules.data?.find((slot) => slot.id === schedule);
  const today = new Intl.DateTimeFormat("sv-SE").format(new Date());

  async function save(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await operation();
      setPage(1);
      setRevision((n) => n + 1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-4">
    <form className={`${card} space-y-4`} onSubmit={(event) => {
      event.preventDefault();
      if (!selected || !hasAvailability(selected) || busy) return;
      void save(async () => {
        await healthApi.bookAppointment(schedule, symptoms.trim());
        setSymptoms("");
        setSchedule(0);
      });
    }}>
      <h2 className="text-lg font-semibold">预约挂号</h2>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="grid gap-1 text-sm">选科室
          <select className={control} value={department || ""} onChange={(e) => {
            setDepartment(Number(e.target.value)); setDoctor(0); setSchedule(0);
          }}><option value="">请选择</option>{departments.data?.map((item) =>
            <option value={item.id} key={item.id}>{item.name}</option>)}</select>
        </label>
        <label className="grid gap-1 text-sm">选医生
          <select className={control} value={doctor || ""} disabled={!department || doctors.busy} onChange={(e) => {
            setDoctor(Number(e.target.value)); setSchedule(0);
          }}><option value="">请选择</option>{doctors.data?.map((item) =>
            <option value={item.id} key={item.id}>{item.name} {item.title}</option>)}</select>
        </label>
        <label className="grid gap-1 text-sm">选日期
          <input className={control} type="date" value={date} min={today} disabled={!doctor}
            onChange={(e) => { setDate(e.target.value); setSchedule(0); }} />
        </label>
      </div>
      {department > 0 && doctors.data?.length === 0 && <p>这个科室暂无医生。</p>}
      {departments.data?.length === 0 && <p>暂无可预约科室。</p>}
      {doctor > 0 && date && <fieldset className="space-y-2">
        <legend className="text-sm">选时段</legend>
        {schedules.data?.length === 0 && <p>当天暂无号源。</p>}
        <div className="flex flex-wrap gap-2">{schedules.data?.map((slot) => (
          <label key={slot.id} className={control}>
            <input type="radio" name="schedule" disabled={!hasAvailability(slot)} checked={slot.id === schedule}
              onChange={() => setSchedule(slot.id)} /> {slots[slot.timeSlot] ?? slot.timeSlot}
            {hasAvailability(slot) ? ` · 余 ${slot.maxPatients - slot.bookedCount}` : " · 不可预约"}
          </label>
        ))}</div>
      </fieldset>}
      {selected && <label className="grid gap-1 text-sm">症状描述
        <textarea className={control} value={symptoms} onChange={(e) => setSymptoms(e.target.value)} />
      </label>}
      <Feedback busy={busy || departments.busy || doctors.busy || schedules.busy} error={error || departments.error || doctors.error || schedules.error} />
      <button className={action} disabled={!selected || !hasAvailability(selected) || busy}>提交预约</button>
    </form>
    <section className={`${card} space-y-3`}>
      <h2 className="text-lg font-semibold">我的预约</h2>
      <Feedback {...appointments} />
      {appointments.data?.length === 0 && <p>暂无预约记录。</p>}
      {appointments.data?.map((item) => <article key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div><p className="font-medium">{item.doctorName} {item.departmentName}</p>
          <p className="text-sm text-slate-600">{item.appointmentDate ?? item.scheduleDate} · {item.timeSlotName ?? slots[item.timeSlot] ?? item.timeSlot} · {appointmentStatus[item.status] ?? "未知状态"}</p>
          {item.serialNumber != null && <p className="text-sm">排号 {item.serialNumber}</p>}
        </div>
        {item.status === 0 && <button type="button" className={control} disabled={busy} onClick={() => {
          if (window.confirm("确认取消这条预约？")) void save(() => healthApi.cancelAppointment(item.id));
        }}>取消预约</button>}
      </article>)}
      <div className="flex gap-2">
        {page > 1 && <button className={control} onClick={() => setPage(page - 1)}>上一页</button>}
        {(appointments.data?.length ?? 0) >= 10 && <button className={control} onClick={() => setPage(page + 1)}>下一页</button>}
      </div>
    </section>
  </div>;
}
