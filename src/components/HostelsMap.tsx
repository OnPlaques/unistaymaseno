import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { formatKES, Campus, CAMPUSES } from "@/lib/unistay";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const CAMPUS_CENTERS: Record<Campus | "all", [number, number]> = {
  all: [-0.0067, 34.5985],
  main: [-0.0067, 34.5985],
  kisumu: [-0.0917, 34.7680],
  yala: [0.0991, 34.5376],
};

interface MapHostel {
  id: string;
  title: string;
  rent: number;
  photos?: string[] | null;
  latitude?: number | null;
  longitude?: number | null;
}

const Recenter = ({ center }: { center: [number, number] }) => {
  const map = useMap();
  useEffect(() => { map.setView(center, map.getZoom()); }, [center, map]);
  return null;
};

export const HostelsMap = ({ hostels, campus, height = 520 }: { hostels: MapHostel[]; campus: Campus | "all"; height?: number }) => {
  const center = CAMPUS_CENTERS[campus] ?? CAMPUS_CENTERS.all;
  const pins = hostels.filter(h => typeof h.latitude === "number" && typeof h.longitude === "number");

  return (
    <div style={{ height }} className="overflow-hidden rounded-2xl border">
      <MapContainer center={center} zoom={13} style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Recenter center={center} />
        {pins.map((h) => (
          <Marker key={h.id} position={[h.latitude as number, h.longitude as number]}>
            <Popup>
              <div className="w-48 space-y-2">
                {h.photos && h.photos[0] && (
                  <img src={h.photos[0]} alt={h.title} className="h-24 w-full rounded object-cover" />
                )}
                <div className="font-semibold text-sm">{h.title}</div>
                <div className="text-xs text-muted-foreground">{formatKES(h.rent)}/mo</div>
                <Button asChild size="sm" className="w-full">
                  <Link to={`/hostels/${h.id}`}>View Listing</Link>
                </Button>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};
