import type { Bottle, WheelFamily } from "../types";
import { wheelColorClass } from "../lib/colors";
import { detailBottle } from "../lib/library";
import { subgroupClusters } from "../lib/wheel";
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
          {clusters.map(({ subgroup, color, descriptors }) => (
            <div
              key={`${color}|${subgroup}`}
              className={`flavor-cluster ${wheelColorClass(color)}`}
              role="group"
              aria-label={subgroup}
            >
              <span className="flavor-cluster-label">{subgroup}</span>
              {descriptors.map((descriptor) => (
                <span key={descriptor} className={`tag wheel-term term-descriptor ${wheelColorClass(color)}`}>
                  {descriptor}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** An opened bottle's flavor: its Characteristics on the left, and the large wheel on the right. */
export function FlavorSection({ wheel, bottles, onClick }: Terms & { onClick?: () => void }) {
  return (
    <div className="detail-flavors">
      <div className="detail-terms">
        <WheelClusters wheel={wheel} bottles={bottles} onClick={onClick} />
      </div>
      {wheel.length ? (
        <div className="detail-wheel">
          <WheelPicture wheel={wheel} bottle={detailBottle(bottles)} size="large" />
        </div>
      ) : null}
    </div>
  );
}
