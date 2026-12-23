"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { PricingTable } from "@clerk/nextjs";
import { PLAN_LIMITS } from "@/lib/subscription-constants";

const FREE_PLAN_FEATURES = [
  `${PLAN_LIMITS.free.maxBooks} book`,
  `${PLAN_LIMITS.free.maxSessionsPerMonth} sessions per month`,
  `${PLAN_LIMITS.free.maxSessionMinutes} minutes per session`,
  PLAN_LIMITS.free.hasSessionHistory
    ? "Session history included"
    : "No session history",
];

const FREE_FEATURE_MARKER = "data-bookwise-free-feature";

export default function SubscriptionPricingTable() {
  const pricingTableRef = useRef<HTMLDivElement>(null);
  const [freeFeaturesList, setFreeFeaturesList] =
    useState<HTMLUListElement | null>(null);

  useEffect(() => {
    const root = pricingTableRef.current;
    if (!root) return;

    const syncFreeFeaturesList = () => {
      const list = root.querySelector<HTMLUListElement>(
        ".cl-pricingTableCard__free_user .cl-pricingTableCardFeaturesList",
      );
      if (!list) {
        setFreeFeaturesList(null);
        return;
      }

      const children = Array.from(list.children);
      const isEmptyOrManaged = children.every((child) =>
        child.hasAttribute(FREE_FEATURE_MARKER),
      );
      setFreeFeaturesList(isEmptyOrManaged ? list : null);
    };

    const observer = new MutationObserver(syncFreeFeaturesList);
    observer.observe(root, { childList: true, subtree: true });
    syncFreeFeaturesList();

    return () => observer.disconnect();
  }, []);

  return (
    <div className="clerk-pricing-table" ref={pricingTableRef}>
      <PricingTable
        for="user"
        ctaPosition="bottom"
        appearance={{
          elements: {
            pricingTableCard: "bookwise-pricing-card",
            pricingTableCardBody: "bookwise-pricing-card-body",
            pricingTableCardFeatures: "bookwise-pricing-card-features",
            pricingTableCardFeaturesList: "bookwise-pricing-features-list",
            pricingTableCardFeaturesListItem:
              "bookwise-pricing-feature-item",
            pricingTableCardFeaturesListItemTitle:
              "bookwise-pricing-feature-label",
            pricingTableCardFooter: "bookwise-pricing-card-footer",
          },
          variables: {
            colorPrimary: "#663820",
            colorBackground: "#fff6e5",
            colorText: "#212a3b",
          },
        }}
        checkoutProps={{
          appearance: {
            variables: {
              colorPrimary: "#663820",
            },
          },
        }}
        newSubscriptionRedirectUrl="/"
      />
      {freeFeaturesList &&
        createPortal(
          FREE_PLAN_FEATURES.map((feature) => (
            <li
              key={feature}
              className="bookwise-pricing-feature-item"
              data-bookwise-free-feature="true"
            >
              <Check
                aria-hidden="true"
                className="shrink-0"
              />
              <span className="bookwise-pricing-feature-content">
                <p className="bookwise-pricing-feature-label">{feature}</p>
              </span>
            </li>
          )),
          freeFeaturesList,
        )}
    </div>
  );
}
