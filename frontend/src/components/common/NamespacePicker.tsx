// Picks namespaces from a list that can be searched: all of them, or any set.
import { useId, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/i18n";
import { cn } from "@/utils";

const ALL = "";

export function NamespacePicker(props: {
  all: string[];
  selected: string[]; // empty means all
  onChange: (ns: string[]) => void;
  single?: boolean; // only one, or all
}) {
  const t = useT();
  const { selected } = props;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1); // the option that Enter picks
  const list = useRef<HTMLDivElement>(null);
  const id = useId();

  const q = query.trim().toLowerCase();
  const names = [...selected.filter((ns) => !props.all.includes(ns)), ...props.all];
  const options = q ? names.filter((ns) => ns.toLowerCase().includes(q)) : [ALL, ...names];
  const search = (text: string) => {
    setQuery(text);
    setActive(text.trim() ? 0 : -1);
    list.current?.scrollTo(0, 0);
  };
  const move = (to: number) => {
    setActive(to);
    list.current?.children[to]?.scrollIntoView({ block: "nearest" });
  };
  const pick = (ns: string | undefined) => {
    if (ns === undefined) return;
    if (ns === ALL) props.onChange([]);
    else if (props.single) {
      if (!selected.includes(ns)) props.onChange([ns]); // other pages may show more than this one
    } else {
      props.onChange(selected.includes(ns) ? selected.filter((n) => n !== ns) : [...selected, ns].sort());
      return; // stays open to pick more
    }
    setOpen(false);
  };

  return (
    <Popover
      modal // a click outside only closes it
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) search("");
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 w-48 justify-between font-normal" title={selected.join(", ")}>
          <span className="truncate">{selected.length === 0 ? t("common.allNamespaces") : selected.length === 1 ? selected[0] : t("resource.list.namespacesCount", { count: selected.length })}</span>
          <ChevronDownIcon className="size-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64" onOpenAutoFocus={() => list.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" })}>
        <Input
          role="combobox"
          aria-expanded
          aria-controls={id}
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          className="mb-1 h-8"
          placeholder={t("common.search")}
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            // WebKit ends a composition before the Enter that did it, which only has this code
            if (e.nativeEvent.isComposing || e.keyCode === 229) return;
            if (e.key === "ArrowDown") move(Math.min(active + 1, options.length - 1));
            else if (e.key === "ArrowUp") move(Math.max(active - 1, 0));
            else if (e.key === "Enter") pick(options[active]);
            else return;
            e.preventDefault();
          }}
        />
        <div ref={list} id={id} role="listbox" aria-multiselectable={!props.single} className="max-h-72 overflow-y-auto">
          {options.map((ns, i) => {
            const checked = ns === ALL ? selected.length === 0 : selected.includes(ns);
            return (
              <div
                key={ns}
                id={`${id}-${i}`}
                role="option"
                aria-selected={checked}
                className={cn("relative cursor-default truncate rounded-md py-1.5 pr-2.5 pl-8 text-[13px] select-none", i === active && "bg-accent text-accent-foreground")}
                title={ns || undefined}
                onMouseDown={(e) => e.preventDefault()} // the focus stays in the search
                onMouseMove={() => setActive(i)}
                onClick={() => pick(ns)}
              >
                {checked && <CheckIcon className="absolute top-2 left-2 size-3.5 text-primary" />}
                {ns || t("common.allNamespaces")}
              </div>
            );
          })}
          {options.length === 0 && <p className="px-2.5 py-1.5 text-[13px] text-muted-foreground">{t("shell.palette.nothing")}</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
