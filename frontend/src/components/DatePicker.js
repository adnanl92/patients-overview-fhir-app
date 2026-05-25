import { useState } from 'react';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/**
 * DatePicker — wraps shadcn Calendar in a Popover.
 * value: string "YYYY-MM-DD" | ""
 * onChange: (val: string) => void
 */
export function DatePicker({ value, onChange, placeholder = 'Select date', className = '', testId }) {
  const [open, setOpen] = useState(false);

  // Parse string → Date object safely
  const dateValue = value ? (() => {
    const d = new Date(value + 'T00:00:00');
    return isNaN(d.getTime()) ? undefined : d;
  })() : undefined;

  const handleSelect = (date) => {
    if (date) {
      onChange(format(date, 'yyyy-MM-dd'));
      setOpen(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          data-testid={testId || 'date-picker-trigger'}
          className={`justify-start text-left font-normal max-w-xs w-full ${
            value ? 'text-slate-900' : 'text-slate-400'
          } ${className}`}
        >
          <CalendarIcon className="mr-2 h-4 w-4 opacity-50 shrink-0" />
          {value || <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={dateValue}
          onSelect={handleSelect}
          initialFocus
          captionLayout="dropdown"
          fromYear={1900}
          toYear={new Date().getFullYear()}
          disabled={(date) => date > new Date()}
        />
      </PopoverContent>
    </Popover>
  );
}
