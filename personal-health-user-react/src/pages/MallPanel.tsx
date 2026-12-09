import { useCallback, useState } from "react";
import type { MallAddress, MallQuery } from "../services/apiContract";
import { healthApi } from "../services/healthApi";
import { action, card, control, Feedback, useLoad } from "./FeatureControls";
import { coverUrl } from "./NewsPanels";

const statuses = ["待付款", "待发货", "待收货", "已完成", "已取消", "退款中"];
const blankAddress = { receiverName: "", receiverPhone: "", province: "", city: "", district: "", detailAddress: "" };
const addressLabels = {
  receiverName: "收件人", receiverPhone: "联系电话", province: "省", city: "市", district: "区县", detailAddress: "详细地址",
};

export function expandPriceBounds(previous: [number, number], values: number[]): [number, number] {
  const prices = values.filter(Number.isFinite);
  if (!prices.length) return previous;
  return [Math.min(previous[0], ...prices), Math.max(previous[1], ...prices)];
}

export function MallPanel() {
  const [keyword, setKeyword] = useState("");
  const [filters, setFilters] = useState<MallQuery>({});
  const [page, setPage] = useState(1);
  const [bounds, setBounds] = useState<[number, number]>([0, 0]);
  const [maximum, setMaximum] = useState<number>();
  const [minimum, setMinimum] = useState<number>();
  const [revision, setRevision] = useState(0);
  const [addressId, setAddressId] = useState(0);
  const [addingAddress, setAddingAddress] = useState(false);
  const [address, setAddress] = useState<Omit<MallAddress, "id">>(blankAddress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const categories = useLoad(healthApi.getMallCategories);
  const products = useLoad(useCallback(async () => {
    return healthApi.getMallProducts({ ...filters, current: page, size: 12 });
  }, [filters, page]));
  const cart = useLoad(useCallback(() => healthApi.getCart(), [revision]));
  const addresses = useLoad(useCallback(() => healthApi.getMallAddresses(), [revision]));
  const orders = useLoad(useCallback(() => healthApi.getMallOrders(), [revision]));
  const [lo, hi] = expandPriceBounds(bounds, products.data?.map((item) => item.price) ?? []);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await job(); setRevision((n) => n + 1); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  function apply(next: MallQuery) {
    setBounds([lo, hi]);
    setPage(1);
    setFilters(next);
  }
  function commitPrice() {
    const minPrice = minimum != null && minimum > lo ? minimum : undefined;
    const maxPrice = maximum != null && maximum < hi ? maximum : undefined;
    setMinimum(minPrice);
    setMaximum(maxPrice);
    if (filters.minPrice !== minPrice || filters.maxPrice !== maxPrice) apply({ ...filters, minPrice, maxPrice });
  }

  return <div className="space-y-4">
    <h1 className="text-xl font-semibold">健康商城</h1>
    <Feedback busy={busy} error={error} />
    <section className={`${card} space-y-4`}>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); apply({ ...filters, keyword: keyword.trim() || undefined }); }}>
        <input className={control} value={keyword} aria-label="商品关键词" placeholder="搜索商品" onChange={(e) => setKeyword(e.target.value)} />
        <select className={control} value={filters.categoryId ?? ""} aria-label="商品分类"
          onChange={(e) => apply({ ...filters, categoryId: Number(e.target.value) || undefined })}>
          <option value="">全部分类</option>
          {categories.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select className={control} value={filters.productType ?? ""} aria-label="商品类型"
          onChange={(e) => apply({ ...filters, productType: e.target.value || undefined })}>
          <option value="">全部类型</option>
          <option value="drug">药品</option>
          <option value="device">医疗器械</option>
          <option value="health">保健品</option>
        </select>
        <button className={action}>搜索</button>
      </form>
      {hi > lo && <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">最低价格 ¥{minimum ?? lo}
          <input type="range" min={lo} max={hi} step=".01" value={minimum ?? lo}
            onChange={(e) => setMinimum(Math.min(Number(e.target.value), maximum ?? hi))}
            onPointerUp={commitPrice} onKeyUp={commitPrice} onBlur={commitPrice} />
        </label>
        <label className="grid gap-1 text-sm">最高价格 ¥{maximum ?? hi}
          <input type="range" min={lo} max={hi} step=".01" value={maximum ?? hi}
            onChange={(e) => setMaximum(Math.max(Number(e.target.value), minimum ?? lo))}
            onPointerUp={commitPrice} onKeyUp={commitPrice} onBlur={commitPrice} />
        </label>
      </div>}
      <Feedback busy={products.busy || categories.busy} error={products.error || categories.error} />
      {products.data?.length === 0 && <p>没有符合条件的商品。</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {products.data?.map((item) => <article className="flex flex-col gap-2 rounded-xl border p-3" key={item.id}>
          <img className="h-28 w-full rounded-lg object-cover" src={coverUrl(item.cover)} alt="" />
          <h2 className="font-medium">{item.name}</h2>
          {item.description && <p className="line-clamp-2 text-sm text-slate-600">{item.description}</p>}
          <p>¥{Number.isFinite(item.price) ? item.price.toFixed(2) : "—"}</p>
          <button className={action} disabled={busy || item.stock === 0} onClick={() => void run(() => healthApi.addToCart(item.id, 1))}>
            {item.stock === 0 ? "缺货" : "加入购物车"}
          </button>
        </article>)}
      </div>
      <div className="flex gap-2">
        {page > 1 && <button className={control} onClick={() => { setBounds([lo, hi]); setPage(page - 1); }}>上一页</button>}
        {products.data?.length === 12 && <button className={control} onClick={() => { setBounds([lo, hi]); setPage(page + 1); }}>下一页</button>}
      </div>
    </section>
    <section className={`${card} space-y-3`}>
      <h2 className="font-semibold">购物车</h2>
      <Feedback {...cart} />
      {cart.data?.length === 0 && <p>购物车为空。</p>}
      {cart.data?.map((item) => <div className="flex flex-wrap items-center gap-2 border-b pb-2" key={item.id}>
        <span className="flex-1">{item.productName} · ¥{item.productPrice} × {item.quantity}</span>
        <button className={control} disabled={busy} aria-label={`减少 ${item.productName}`}
          onClick={() => void run(() => item.quantity <= 1 ? healthApi.deleteCartItem(item.id) : healthApi.updateCart(item.id, item.quantity - 1))}>−</button>
        <button className={control} disabled={busy || (item.stock != null && item.stock <= item.quantity)} aria-label={`增加 ${item.productName}`}
          onClick={() => void run(() => healthApi.updateCart(item.id, item.quantity + 1))}>＋</button>
        <button className={control} disabled={busy} onClick={() => void run(() => healthApi.deleteCartItem(item.id))}>移除</button>
      </div>)}
      <label className="grid max-w-md gap-1 text-sm">收货地址
        <select className={control} value={addressId || ""} onChange={(e) => setAddressId(Number(e.target.value))}>
          <option value="">请选择收货地址</option>
          {addresses.data?.map((item) => <option key={item.id} value={item.id}>
            {item.receiverName} · {item.province}{item.city}{item.district}{item.detailAddress}
          </option>)}
        </select>
      </label>
      <Feedback {...addresses} />
      <div className="flex flex-wrap gap-2">
        <button className={control} onClick={() => setAddingAddress(!addingAddress)}>{addingAddress ? "收起地址表单" : "新增地址"}</button>
        <button className={action} disabled={busy || !addresses.data?.some((item) => item.id === addressId) || !cart.data?.length}
          onClick={() => void run(() => healthApi.createMallOrder(addressId))}>提交订单</button>
      </div>
      {addingAddress && <form className="grid gap-2 sm:grid-cols-2" onSubmit={(e) => {
        e.preventDefault();
        void run(async () => { await healthApi.addMallAddress(address); setAddress(blankAddress); setAddingAddress(false); });
      }}>
        {(Object.keys(addressLabels) as Array<keyof typeof addressLabels>).map((key) => (
          <label className="grid gap-1 text-sm" key={key}>{addressLabels[key]}
            <input className={control} required value={address[key]} onChange={(e) => setAddress({ ...address, [key]: e.target.value })} />
          </label>
        ))}
        <button className={action} disabled={busy}>保存地址</button>
      </form>}
    </section>
    <section className={`${card} space-y-3`}>
      <h2 className="font-semibold">我的订单</h2>
      <Feedback {...orders} />
      {orders.data?.length === 0 && <p>暂无订单。</p>}
      {orders.data?.map((item) => <article className="space-y-2 border-b pb-3" key={item.id}>
        <p>{item.orderNo ?? item.id} · {statuses[item.status] ?? "未知状态"}{item.totalAmount != null && ` · ¥${item.totalAmount}`}</p>
        {item.items?.map((entry) => <p className="text-sm" key={entry.id}>{entry.productName} × {entry.quantity}</p>)}
        {item.status === 0 && <button className={action} disabled={busy} onClick={() => void run(() => healthApi.payMallOrder(item.id))}>模拟支付（演示）</button>}
      </article>)}
    </section>
  </div>;
}
