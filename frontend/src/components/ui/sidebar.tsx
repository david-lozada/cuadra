"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import React, { useState, createContext, useContext, useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CuadraLogo } from "@/components/brand/cuadra-logo";

interface Links {
  label: string;
  href: string;
  icon: React.JSX.Element | React.ReactNode;
}

interface SidebarContextProps {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  animate: boolean;
}

const SidebarContext = createContext<SidebarContextProps | undefined>(undefined);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider");
  }
  return context;
};

export const SidebarProvider = ({
  children,
  open: openProp,
  setOpen: setOpenProp,
  animate = true,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  const [openState, setOpenState] = useState(false);

  const open = openProp !== undefined ? openProp : openState;
  const setOpen = setOpenProp !== undefined ? setOpenProp : setOpenState;

  const value = useMemo(
    () => ({ open, setOpen, animate }),
    [open, setOpen, animate],
  );

  return (
    <SidebarContext.Provider value={value}>
      {children}
    </SidebarContext.Provider>
  );
};

export const Sidebar = ({
  children,
  open,
  setOpen,
  animate,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  return (
    <SidebarProvider open={open} setOpen={setOpen} animate={animate}>
      {children}
    </SidebarProvider>
  );
};

export const SidebarBody = (props: React.ComponentProps<typeof motion.div>) => {
  return (
    <>
      <DesktopSidebar {...props} />
      <MobileSidebar {...(props as React.ComponentProps<"div">)} />
    </>
  );
};

export const DesktopSidebar = ({
  className,
  children,
  ...props
}: React.ComponentProps<typeof motion.div>) => {
  return (
    <motion.div
      className={cn(
        "hidden h-full w-[232px] shrink-0 flex-col border-r border-[#222a33] bg-sidebar px-3 pt-3.5 pb-3 text-sidebar-foreground md:flex",
        className,
      )}
      data-sidebar="desktop"
      {...props}
    >
      {children}
    </motion.div>
  );
};

export const MobileSidebar = ({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) => {
  const { open, setOpen } = useSidebar();
  return (
    <>
      <div
        className={cn(
          "flex h-14 w-full flex-row items-center justify-between border-b border-[#222a33] bg-sidebar px-4 text-sidebar-foreground md:hidden",
        )}
        data-sidebar="mobile-bar"
        {...props}
      >
        <CuadraLogo variant="full" size={24} theme="dark" />
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="inline-flex size-9 items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
          aria-label="Toggle menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ x: "-100%", opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "-100%", opacity: 0 }}
              transition={{
                duration: 0.3,
                ease: "easeInOut",
              }}
              className={cn(
                "fixed inset-0 z-[100] flex h-full w-full flex-col bg-sidebar p-4",
                className,
              )}
            >
              <div className="mb-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex size-9 items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {children}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
};

export const SidebarLink = ({
  link,
  className,
  disabled,
  lockMessage,
  ...props
}: {
  link: Links;
  className?: string;
  disabled?: boolean;
  lockMessage?: string;
  [key: string]: unknown;
}) => {
  const content = (
    <>
      {link.icon}
      <span className="inline-block whitespace-nowrap text-sm">{link.label}</span>
    </>
  );

  const classes = cn(
    "flex items-center gap-2 overflow-hidden py-2 pl-1",
    className,
    disabled && "cursor-not-allowed opacity-50",
  );

  if (disabled) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span aria-disabled="true" className={classes}>
            {content}
          </span>
        </TooltipTrigger>
        <TooltipContent>{lockMessage}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Link
      href={link.href}
      className={classes}
      {...props}
    >
      {content}
    </Link>
  );
};
