import { CylinderCarousel } from "@standarui/react/site/cylinder-carousel";
import type { ReactNode } from "react";

const PRODUCTS = [
  { id: "lamp", name: "Desk lamp", link: "See the lamp" },
  { id: "chair", name: "Oak chair", link: "See the chair" },
  { id: "shelf", name: "Wall shelf", link: "See the shelf" },
  { id: "rug", name: "Wool rug", link: "See the rug" },
  { id: "vase", name: "Clay vase", link: "See the vase" },
  { id: "clock", name: "Wall clock", link: "See the clock" },
];

export function CylinderCarouselBasic(): ReactNode {
  return (
    <div data-demo="cylinder-carousel">
      <CylinderCarousel label="Products" prevLabel="Previous" nextLabel="Next">
        {PRODUCTS.map((product) => (
          <div key={product.id}>
            <strong>{product.name}</strong>
            <p>
              <a href={`#${product.id}`}>{product.link}</a>
            </p>
          </div>
        ))}
      </CylinderCarousel>
    </div>
  );
}
