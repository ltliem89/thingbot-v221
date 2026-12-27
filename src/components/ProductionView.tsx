import {
  CASTER_QUARANTINE,
  REPO_INFO,
  UNRESOLVED_GAPS,
} from '../data/p17dData';

const G1_SEQUENCE = [
  { step: '01', title: 'Sửa E07a/shim + hợp nhất bảng mua', desc: 'Mở rộng biên mép rãnh Y từ 0,30 mm lên ≥2,0 mm. Bỏ #21/#22, bổ sung đai 200 mm & kiểm đủ puly 48/36/25/20T×5/60-80T.' },
  { step: '02', title: 'Đo kit thật & caster Đồ Sáng Tạo', desc: 'Xác nhận pitch lỗ X×Z, Ø lỗ, trail, cao tổng, mass thật của caster; đo trục D của TT 1:120 và thứ tự chân PS2/ThingBot.' },
  { step: '03', title: 'In coupon mặt 1 trước → mặt 2 → mặt 3', desc: 'Sai pitch caster ở mặt 1 thì STOP ngay, không in mặt 2–3. E02 dùng bản CAD sửa (1 khối liền), tuyệt đối không in E02 voxel.' },
  { step: '04', title: 'Bench điện W03 (phiếu raw 68 trường)', desc: 'Thử không tải → 1 servo → từng TT → tổ hợp; đo rail servo, dòng M1–M4, sụt áp/reset và mốc pin thấp.' },
  { step: '05', title: 'Bench M3 / thu / xả / S1 / S3 / tời', desc: 'M3 30 lượt (mọi lượt ≥0,20, trung vị ≥0,22 m/s); thu 8 bóng 20 lượt (trung vị ≤13 s, P90 ≤18 s); xả ≥98/100 từng mức 1/4/8.' },
  { step: '06', title: 'Cân 4 điểm & fixture leo Đất', desc: 'Khay 0 và 8 bóng, tổng ≤2.400 g cứng (mục tiêu ≤2.380), caster 28–30%, trái/phải 48–52%. Nước FAIL nên khóa leo Đất đến khi chứng minh traverse.' },
];

export function ProductionView() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-10">
      {/* Caster Provenance Quarantine Guard */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Ranh giới provenance caster (cấm trộn số cũ)
          </h2>
          <p className="text-xs text-slate-600">
            Không trộn 27,7% (partial-8) hoặc 28,27/28,40% (partial-10) với 28,04/28,20% (P17-D SIM). Cả ba đều không phải số cân/tải thật.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">Phiên bản</th>
                <th className="px-4 py-2.5 font-medium">Giá trị caster</th>
                <th className="px-4 py-2.5 font-medium">Trạng thái</th>
                <th className="px-4 py-2.5 font-medium">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {CASTER_QUARANTINE.map((c) => (
                <tr key={c.rev}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{c.rev}</td>
                  <td className="px-4 py-2.5 font-mono font-semibold">{c.value}</td>
                  <td
                    className={`px-4 py-2.5 font-mono text-[11px] font-semibold ${
                      c.status === 'QUARANTINE' ? 'text-slate-500' : 'text-amber-700'
                    }`}
                  >
                    {c.status}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{c.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Production & G1 Sequence */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Trình tự sản xuất số & điều kiện qua G1
          </h2>
          <p className="text-xs text-slate-600">
            Không freeze, không in toàn robot, không tuyên hợp lệ thi khi coupon / bench / cân / BTC chưa xong.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {G1_SEQUENCE.map((s) => (
            <div key={s.step} className="rounded-lg border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="font-mono text-xs font-semibold text-[#1D4ED8] tabular-nums">
                {s.step}
              </div>
              <div className="text-sm font-semibold text-[#0F172A]">{s.title}</div>
              <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Unresolved Gaps (Physical / BTC / Data) */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">
          Chưa làm được — tách rõ vật lí / BTC / dữ liệu
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {UNRESOLVED_GAPS.map((bucket) => (
            <div key={bucket.category} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[#0F172A] border-b border-slate-100 pb-2">
                {bucket.category}
              </h3>
              <ul className="space-y-3 text-xs">
                {bucket.items.map((it) => (
                  <li key={it.title} className="space-y-0.5">
                    <div className="font-medium text-slate-900">{it.title}</div>
                    <div className="text-slate-600 leading-relaxed">
                      Mở lại khi: {it.reopenCondition}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* BTC CHUA_GUI notice */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Gói câu hỏi BTC 7 nhóm — Trạng thái: {REPO_INFO.btcStatus}
          </h2>
          <span className="font-mono text-[11px] text-slate-500">
            06-san-pham-doi/03-TKPro10-goi-BTC-NHIEMVU73.md
          </span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Chưa gửi BTC, chưa gửi RFQ, chưa tự mua hoặc thanh toán. Các trường còn trống để gửi 1 lần duy nhất: <strong>Người nhận</strong>, <strong>Kênh liên hệ</strong>, <strong>Người gửi</strong>.
          Mọi giả định chưa có văn bản BTC tiếp tục khóa bảo thủ: phụ = 0 (không MG90S/UBEC/driver/tụ/tăng-hạ áp), bao tính toàn bộ vật nhô/lá cờ.
        </p>
      </section>
    </div>
  );
}
