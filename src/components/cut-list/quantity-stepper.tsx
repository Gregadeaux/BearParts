"use client";

import { Minus, Plus } from "lucide-react";
import { MAX_QUANTITY } from "@/services/cut-list/cut-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Props {
  name: string;
  value: number;
  onChange: (n: number) => void;
}

/** − n + with a typeable number, for "I need 40 of these". */
export function QuantityStepper({ name, value, onChange }: Props) {
  return (
    <div role="group" aria-label={`Quantity of ${name}`} className="flex items-center gap-1">
      <Button variant="outline" size="icon" aria-label="Fewer" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        <Minus />
      </Button>
      <Input
        key={value}
        aria-label="Quantity"
        inputMode="numeric"
        defaultValue={value}
        className="w-12 text-center tabular-nums"
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={(e) => {
          const next = Number.parseInt(e.target.value, 10);
          if (next > 0 && next !== value) onChange(next);
          else e.target.value = String(value);
        }}
      />
      <Button
        variant="outline"
        size="icon"
        aria-label="More"
        disabled={value >= MAX_QUANTITY}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </Button>
    </div>
  );
}
