/// <reference types="google.maps" />
// components/quotes/address-search.tsx
"use client";

import { useEffect, useRef } from "react";

let mapsOptionsSet = false;

export type PickedAddress = {
  street: string;
  city: string;
  province: string;
  postalCode: string;
};

export function AddressSearch({
  onSelect,
}: {
  onSelect: (a: PickedAddress) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!key || !host.current) return;

    let cancelled = false;
    let el: google.maps.places.PlaceAutocompleteElement | null = null;

    (async () => {
      try {
        const { setOptions, importLibrary } =
          await import("@googlemaps/js-api-loader");

        if (!mapsOptionsSet) {
          setOptions({ key, v: "weekly" });
          mapsOptionsSet = true;
        }

        const { PlaceAutocompleteElement } = await importLibrary("places");
        if (cancelled || !host.current) return;

        el = new PlaceAutocompleteElement({
          includedRegionCodes: ["ca"],
        });
        el.style.width = "100%";
        el.style.colorScheme = "light";
        el.style.backgroundColor = "#ffffff";
        el.style.color = "#0f172a";
        el.style.border = "1px solid #e2e8f0";
        el.style.borderRadius = "0.375rem";
        host.current.appendChild(el);

        el.addEventListener("gmp-select", async (event) => {
          const { placePrediction } =
            event as google.maps.places.PlacePredictionSelectEvent;
          const place = placePrediction.toPlace();
          await place.fetchFields({ fields: ["addressComponents"] });

          const get = (type: string, short = false) => {
            const c = place.addressComponents?.find((x) =>
              x.types.includes(type),
            );
            return c ? ((short ? c.shortText : c.longText) ?? "") : "";
          };

          onSelectRef.current({
            street: [get("street_number"), get("route")]
              .filter(Boolean)
              .join(" "),
            city: get("locality") || get("sublocality") || get("postal_town"),
            province: get("administrative_area_level_1", true),
            postalCode: get("postal_code"),
          });
        });
      } catch (err) {
        console.warn("Google Places failed to load; using manual entry", err);
      }
    })();

    return () => {
      cancelled = true;
      el?.remove();
    };
  }, []);

  if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) return null;

  return (
    <div className="space-y-2">
      <span className="text-sm font-medium">Search your address</span>
      <div ref={host} style={{ colorScheme: "light" }} />
      <p className="text-[13px] text-muted-foreground">
        Pick a suggestion to fill in the fields below, or enter them manually.
      </p>
    </div>
  );
}
