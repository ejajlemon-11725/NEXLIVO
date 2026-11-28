"use client";

import { useState } from "react";

const CAMPUS_PINS = [
  { label: "Main Gate (Gate 1)", address: "Campus Gate 1, Mirpur 12, Dhaka", lat: 23.8282, lng: 90.3654 },
  { label: "North Student Hall", address: "North Hall Gate, Mirpur 12, Dhaka", lat: 23.8305, lng: 90.3672 },
  { label: "Academic Building B", address: "Academic Block B, Campus Zone", lat: 23.8268, lng: 90.3641 },
  { label: "Mirpur 12 Bus Stand", address: "Mirpur 12 Bus Stand, Block C", lat: 23.8245, lng: 90.3665 },
];

export function OsmLocationPicker({
  onSelectAddress,
}: {
  onSelectAddress: (addr: string) => void;
}) {
  const [selected, setSelected] = useState(CAMPUS_PINS[0]);
  const [openMap, setOpenMap] = useState(false);

  const pickPin = (pin: (typeof CAMPUS_PINS)[number]) => {
    setSelected(pin);
    onSelectAddress(`${pin.address} (${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)})`);
  };

  const bbox = `${selected.lng - 0.008},${selected.lat - 0.006},${selected.lng + 0.008},${selected.lat + 0.006}`;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${selected.lat},${selected.lng}`;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
          Free OpenStreetMap Pin Drop
        </span>
        <button
          type="button"
          onClick={() => setOpenMap((v) => !v)}
          className="text-xs font-semibold text-slate-700 underline hover:text-emerald-600"
        >
          {openMap ? "Hide Map" : "Open Map"}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CAMPUS_PINS.map((pin) => (
          <button
            key={pin.label}
            type="button"
            onClick={() => pickPin(pin)}
            className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
              selected.label === pin.label
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400"
            }`}
          >
            {pin.label}
          </button>
        ))}
      </div>

      {openMap && (
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <iframe
            title="NEXLIVO OpenStreetMap"
            src={osmEmbedUrl}
            className="h-44 w-full border-0"
            loading="lazy"
          />
          <div className="bg-white px-2.5 py-1 text-[11px] text-slate-500">
            Pinned: {selected.address} ({selected.lat.toFixed(4)}, {selected.lng.toFixed(4)})
          </div>
        </div>
      )}
    </div>
  );
}
