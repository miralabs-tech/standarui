---
title: Image Tunnel
description: A tunnel lined with images that the scroll of the page goes through, drawn with WebGL
---

A tunnel lined with images. It stays on the screen while its section scrolls, and the scroll goes through it. It is a React component, and a stylesheet. It draws with WebGL, and brings no library.

```tsx
import { ImageTunnel } from "@/standarui/react/site/image-tunnel";

<ImageTunnel label="Projects">
  {projects.map((project) => (
    <a key={project.id} href={project.url}>
      <img src={project.image} alt="" />
      {project.title}
    </a>
  ))}
</ImageTunnel>;
```

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/image-tunnel.css";
```

Add it with `standarui add image-tunnel`.

```demo image-tunnel-basic
```

## The images

Each child is an image: an `img`, with a title and a link if it has any. The tunnel draws the first `img` of each child, whole, whatever its shape. They hang on the left wall, the ceiling, the right wall and the floor, in turn. The title of the image that the scroll has reached is shown under the tunnel.

A click on an image follows its link, like any link: it can be opened in a new tab.

An image that comes from another site needs `crossorigin="anonymous"`, and a server that allows it. Otherwise the browser does not let the tunnel read it: the images stay a list, and the console names the one at fault.

## Going through it

Whatever scrolls the page goes through the tunnel: the wheel, a finger, the keys, the stick of a gamepad. The scroll is the one of the page, and nothing moves on its own.

A link that takes the focus from the keyboard brings its image. The moves of a gamepad go from one image to the next, and leave the tunnel at both ends.

An ancestor with `overflow: hidden` captures the section, and the tunnel no longer stays on the screen. Use `overflow: clip`.

## The height of the section

The section takes the height of its scroll when the code runs, and what comes after it moves down at that moment.

## Screen readers

A screen reader gets a list with every image, its title and its link. The one that the scroll has reached is marked as current.

## Tuning

`--sui-image-tunnel-height` is how tall the tunnel is on the screen. `--sui-image-tunnel-step` is how far the page scrolls from one image to the next. `--sui-image-tunnel-far` is how many images ahead are seen, before they fade out.

```css
.projects {
  --sui-image-tunnel-height: 80vh;
  --sui-image-tunnel-step: 300px;
  --sui-image-tunnel-far: 5;
}
```

## What it costs

It draws only when the page scrolls and the tunnel is on the screen. Each image is copied to the graphics card at the size it is shown, not at the size of its file.

## Reduced motion, print, no WebGL and before the code runs

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, in print, in a browser without WebGL 2, and before the code runs, the images are a plain list that wraps, with their titles and links. `--sui-image-tunnel-width` is how wide an image is in that list, and `--sui-image-tunnel-gap` the space between two images. `data-motion="full"` turns the motion back on against the system preference.

## Reference

```props image-tunnel
```
