import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-medium tracking-tight [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        primary: "border-primary/20 bg-primary/12 text-primary",
        secondary: "border-border/60 bg-secondary text-secondary-foreground",
        // the one solid tag of the app: production stands out without the red of failures
        production: "border-transparent bg-foreground font-semibold text-background",
        destructive: "border-destructive/20 bg-destructive/12 text-destructive",
        warning: "border-warning/25 bg-warning/12 text-warning",
        info: "border-info/20 bg-info/12 text-info",
        outline: "border-border/85 bg-background/50 text-muted-foreground",
      },
    },
    defaultVariants: { variant: "outline" },
  },
);

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge };
