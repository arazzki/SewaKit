"use client";

import React, { useState, type FC } from "react";
import { motion, MotionConfig, type Transition } from "motion/react";
import {
  ChevronDown,
  ArrowUpRight,
} from "lucide-react";
import useMeasure from "react-use-measure";
import Button from "@/components/ui/button";

export interface AccordionItemData {
  id: number;
  title: string;
  icon: React.ReactNode;
  content: string;
  links?: { label: string; href: string }[];
}

interface AccordionItemProps {
  item: AccordionItemData;
  setOpenId: (id: number | null) => void;
  index: number;
  total: number;
  openIndex: number;
}

export interface AccordionProps {
  items: AccordionItemData[];
  defaultOpenId?: number | null;
  className?: string;
}

const springTransition: Transition = {
  type: "spring",
  stiffness: 600,
  damping: 50,
  mass: 1,
};

const AccordionItem: FC<AccordionItemProps> = ({
  item,
  setOpenId,
  index,
  total,
  openIndex,
}) => {
  const [ref, bounds] = useMeasure();
  const isOpen = index === openIndex;

  const isFirst = index === 0;
  const isLast = index === total - 1;

  const isBeforeOpen = index === openIndex - 1;
  const isAfterOpen = index === openIndex + 1;

  const isAlone = (isAfterOpen && isLast) || (isBeforeOpen && isFirst);

  const BORDER_WIDTH = "1px";
  const BORDER_STYLE = "solid";
  const borderTopWidth =
    isFirst || isAfterOpen || isOpen ? BORDER_WIDTH : "0px";
  const borderBottomWidth =
    isLast || isBeforeOpen || isOpen ? BORDER_WIDTH : "0px";

  const RADIUS = 14;
  let borderTopLeftRadius = 0;
  let borderTopRightRadius = 0;
  let borderBottomLeftRadius = 0;
  let borderBottomRightRadius = 0;

  if (isOpen || isAlone) {
    borderTopLeftRadius = RADIUS;
    borderTopRightRadius = RADIUS;
    borderBottomLeftRadius = RADIUS;
    borderBottomRightRadius = RADIUS;
  } else if (isBeforeOpen) {
    borderBottomLeftRadius = RADIUS;
    borderBottomRightRadius = RADIUS;
  } else if (isAfterOpen) {
    borderTopLeftRadius = RADIUS;
    borderTopRightRadius = RADIUS;
  } else if (isFirst) {
    borderTopLeftRadius = RADIUS;
    borderTopRightRadius = RADIUS;
  } else if (isLast) {
    borderBottomLeftRadius = RADIUS;
    borderBottomRightRadius = RADIUS;
  }

  return (
    <MotionConfig transition={springTransition}>
      <motion.li layout className="list-none">
        <motion.div
          animate={{
            borderTopLeftRadius,
            borderTopRightRadius,
            borderBottomLeftRadius,
            borderBottomRightRadius,
          }}
          className={`overflow-hidden border-solid transition-colors will-change-transform ${
            isOpen
              ? "glass-panel-strong border-white/90"
              : "glass-panel-subtle border-white/70 hover:bg-white/55"
          }`}
          style={{
            borderTopWidth,
            borderBottomWidth,
            borderLeftWidth: BORDER_WIDTH,
            borderRightWidth: BORDER_WIDTH,
            borderStyle: BORDER_STYLE,
            marginBlock: isOpen ? "8px" : "0px",
          }}
        >
          <button
            type="button"
            onClick={() => setOpenId(isOpen ? null : item.id)}
            className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  isOpen
                    ? "border-ink bg-ink text-white [&>*]:text-white"
                    : "border-hairline bg-surface-muted text-ink"
                }`}
              >
                {item.icon}
              </div>

              <div className="min-w-0">
                <span className="block truncate text-sm font-semibold tracking-tight text-ink">
                  {item.title}
                </span>
              </div>
            </div>

            <motion.div
              animate={{ rotate: isOpen ? 180 : 0 }}
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                isOpen
                  ? "border-accent bg-accent text-white"
                  : "border-hairline bg-surface text-ink-muted"
              }`}
            >
              <ChevronDown className="size-3.5" />
            </motion.div>
          </button>

          <motion.div
            initial={false}
            animate={{
              height: isOpen ? bounds.height : 0,
              opacity: isOpen ? 1 : 0,
            }}
            className="overflow-hidden will-change-transform"
          >
            <div ref={ref}>
              <div className="border-t border-surface-muted px-4 pb-4 pt-3 text-xs leading-relaxed text-ink-muted">
                <p>{item.content}</p>
                {item.links && item.links.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    {item.links.map((link) => (
                      <Button key={link.href} href={link.href} size="xs">
                        <span>{link.label}</span>
                        <ArrowUpRight className="size-3" />
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      </motion.li>
    </MotionConfig>
  );
};

export const Accordion: FC<AccordionProps> = ({
  items,
  defaultOpenId = 1,
  className = "",
}) => {
  const [openId, setOpenId] = useState<number | null>(defaultOpenId);
  const openIndex = items.findIndex((item) => item.id === openId);

  return (
    <div className={`w-full ${className}`}>
      <ul className="w-full">
        {items.map((item, index) => (
          <AccordionItem
            key={item.id}
            item={item}
            setOpenId={setOpenId}
            index={index}
            total={items.length}
            openIndex={openIndex}
          />
        ))}
      </ul>
    </div>
  );
};

export default Accordion;
