import { CAMPUSES, Campus } from "@/lib/unistay";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin } from "lucide-react";

interface Props {
  value: Campus | "all";
  onChange: (v: Campus | "all") => void;
  className?: string;
}

export const CampusSelect = ({ value, onChange, className }: Props) => (
  <Select value={value} onValueChange={(v) => onChange(v as Campus | "all")}>
    <SelectTrigger className={className}>
      <MapPin className="mr-2 h-4 w-4 text-primary" />
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="all">All Maseno Campuses</SelectItem>
      {CAMPUSES.map((c) => (
        <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
      ))}
    </SelectContent>
  </Select>
);
