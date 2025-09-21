// src/components/DeliveryLegend.jsx
const COLORS = {
  placed:   "#4F8EF7", // blue
  expected: "#9B6BFA", // purple
  received: "#1DBE7B", // green
  cancelled:"#F25C54", // red
  holiday:  "#F4A62A", // orange
};

function Chip({ color, label }) {
  return (
    <span className="inline-flex items-center gap-2 mr-4 mb-2">
      <span
        className="inline-block rounded"
        style={{ width: 14, height: 14, background: color }}
      />
      <span className="text-sm">{label}</span>
    </span>
  );
}

export default function DeliveryLegend() {
  return (
    <div className="flex flex-wrap items-center">
      <span className="font-semibold mr-3">Legend:</span>
      <Chip color={COLORS.placed}    label="Order Placed" />
      <Chip color={COLORS.expected}  label="Expected Delivery" />
      <Chip color={COLORS.received}  label="Received" />
      <Chip color={COLORS.cancelled} label="Cancelled" />
      <Chip color={COLORS.holiday}   label="Poya/Public Holiday" />
    </div>
  );
}
