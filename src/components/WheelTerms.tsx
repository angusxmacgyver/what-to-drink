import type { ReactNode } from "react";
import type { Bottle, WheelFamily } from "../types";
import { wheelColorClass } from "../lib/colors";
import { detailBottle } from "../lib/library";
import { usePhone } from "../lib/usePhone";
import { byFamily, subgroupClusters } from "../lib/wheel";
import { WheelPicture } from "./WheelPicture";

type Terms = { wheel: WheelFamily[]; bottles: Bottle[] };

export function WheelClusters({ wheel, bottles, onClick }: Terms & { onClick?: () => void }) {
  const clusters = subgroupClusters(wheel, bottles);
  if (!clusters.length) return null;
  return (
    <div className={onClick ? "flavors grouped toggles" : "flavors grouped"} onClick={onClick}>
      <div className="flavor-lane">
        <span className="flavor-lane-label">Characteristics</span>
        <div className="flavor-lane-content">
          {byFamily(clusters).map((subgroups) => (
            <div key={subgroups[0].family ?? ""} className={`flavor-family ${wheelColorClass(subgroups[0].color)}`}>
              {subgroups.map(({ subgroup, descriptors }) => (
                <div key={subgroup} className="flavor-cluster" role="group" aria-label={subgroup}>
                  <span className="flavor-cluster-label">{subgroup}</span>
                  {descriptors.length ? <span className="flavor-descriptors">{descriptors.join(", ")}</span> : null}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The top of an opened bottle's Detail: its facts, its Characteristics and the large wheel. The wheel sits beside
 * the other two, or on a phone between them. The markup follows the order shown, so a screen reader hears it too.
 */
export function FlavorSection({ wheel, bottles, facts, onClick }: Terms & { facts: ReactNode; onClick?: () => void }) {
  const phone = usePhone();
  const terms = <WheelClusters wheel={wheel} bottles={bottles} onClick={onClick} />;
  const picture = wheel.length ? (
    <div className="detail-wheel">
      <WheelPicture wheel={wheel} bottle={detailBottle(bottles)} size="large" />
    </div>
  ) : null;
  if (phone) {
    return (
      <>
        {facts}
        {picture}
        {terms}
      </>
    );
  }
  return (
    <div className="detail-top">
      <div className="detail-beside">
        {facts}
        {terms}
      </div>
      {picture}
    </div>
  );
}
