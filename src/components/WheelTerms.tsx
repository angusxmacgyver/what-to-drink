import type { Bottle, WheelFamily } from "../types";
import { wheelColorClass } from "../lib/colors";
import { detailBottle } from "../lib/library";
import { subgroupClusters } from "../lib/wheel";
import { WheelPicture } from "./WheelPicture";

type Cluster = ReturnType<typeof subgroupClusters>[number];

/** Neighboring Subgroups of one Family, so a layout can draw the Family as one block. */
function byFamily(clusters: Cluster[]): Cluster[][] {
  const families: Cluster[][] = [];
  for (const cluster of clusters) {
    const last = families.at(-1);
    if (last && last[0].color === cluster.color) last.push(cluster);
    else families.push([cluster]);
  }
  return families;
}

type Terms = { wheel: WheelFamily[]; bottles: Bottle[] };

export function WheelClusters({ wheel, bottles, onClick }: Terms & { onClick?: () => void }) {
  const clusters = subgroupClusters(wheel, bottles);
  if (!clusters.length) return null;
  return (
    <div className={onClick ? "flavors grouped toggles" : "flavors grouped"} onClick={onClick}>
      <div className="flavor-lane">
        <span className="flavor-lane-label">Characteristics</span>
        <div className="flavor-lane-content">
          {byFamily(clusters).map((family) => (
            <div key={family[0].subgroup} className={`flavor-family ${wheelColorClass(family[0].color)}`}>
              {family.map(({ subgroup, color, descriptors }) => (
                <div
                  key={`${color}|${subgroup}`}
                  className={`flavor-cluster ${wheelColorClass(color)}`}
                  role="group"
                  aria-label={subgroup}
                >
                  <span className="flavor-cluster-label">{subgroup}</span>
                  {descriptors.length ? (
                    <span className="flavor-descriptors">
                      {descriptors.map((descriptor) => (
                        <span key={descriptor} className={`tag wheel-term term-descriptor ${wheelColorClass(color)}`}>
                          {descriptor}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </div>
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
