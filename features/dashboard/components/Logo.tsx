import { cn } from "@/lib/utils";
import { site } from "@/features/site";
import { SiteMark, splitName } from "@/features/site/SiteLogo";
import { LogoIcon } from "./LogoIcon";

interface LogoProps {
  className?: string;
  textClassName?: string;
  iconClassName?: string;
  variant?: "default" | "sidebar";
}

// Marca del panel: isotipo (site.config.ts → brand.logo.mark o monograma) + nombre del sitio.
export const Logo = ({ className, textClassName, iconClassName, variant = "default" }: LogoProps) => {
  const isSidebar = variant === "sidebar";
  const { lead, rest } = splitName(site.brand.name);
  return (
    <div className={cn(className, "flex items-center text-left", isSidebar ? "gap-2" : "gap-3")}>
      <span className={cn("grid shrink-0 place-items-center rounded-md bg-foreground text-background", isSidebar ? "size-8" : "size-11", iconClassName)}>
        <SiteMark title="" className={isSidebar ? "h-6 w-auto" : "h-8 w-auto"} />
      </span>
      <div className="flex flex-col justify-center">
        <span className={cn(textClassName, "font-semibold uppercase tracking-[0.12em] text-foreground", isSidebar ? "text-[13px] leading-none" : "text-lg leading-none")}>
          {lead}
        </span>
        {rest && (
          <span className={cn("mt-1 font-medium uppercase text-muted-foreground", isSidebar ? "text-[10px] leading-none tracking-[0.28em]" : "text-[11px] tracking-[0.3em]")}>
            {rest}
          </span>
        )}
      </div>
    </div>
  );
};

export { LogoIcon };
