---
title: Image Sphere
description: Images on a sphere that turns by hand, by key or by gamepad, drawn with WebGL
---

Images on a sphere that is turned by hand, by key or by gamepad. It is a React component, and a stylesheet. It draws with WebGL, and brings no library.

```tsx
import { ImageSphere } from "@/standarui/react/site/image-sphere";

<ImageSphere label="Projects" prevLabel="Previous" nextLabel="Next">
  {projects.map((project) => (
    <a key={project.id} href={project.url}>
      <img src={project.image} alt="" />
      {project.title}
    </a>
  ))}
</ImageSphere>;
```

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/image-sphere.css";
```

Add it with `standarui add image-sphere`. It brings `button`, which the two buttons are made of.

```demo image-sphere-basic
```

## The images

Each child is an image: an `img`, with a title and a link if it has any. The sphere draws the first `img` of each child, whole, whatever its shape. The title of the image that faces is shown under the sphere.

The first images stand around the middle of the sphere, and the first one faces. `defaultIndex` chooses another, from 0. Use at least eleven images: with fewer, the sphere is mostly empty.

An image that comes from another site needs `crossorigin="anonymous"`, and a server that allows it. Otherwise the browser does not let the sphere read it: the images stay a list, and the console names the one at fault.

## Turning it

A drag turns the sphere, and it stops on the nearest image. A finger turns it sideways, and scrolls the page when it goes up or down. The wheel always scrolls the page.

A click on an image brings it to the front. A click on the one that faces follows its link, like any link: it can be opened in a new tab.

The four arrow keys go from one image to the next, except in a text field, and so do the moves of a gamepad. Above the highest image and below the lowest, the key or the move is left to the page. The two buttons go through every image in order, and go round. `prevLabel` and `nextLabel` name them, and `label` names the sphere.

A link that takes the focus from the keyboard comes to the front.

It never turns on its own.

## Controlled use

With `index`, the app owns the value, and `onIndexChange` tells it which image was asked for. The sphere turns to a new `index` by the shortest way.

## Icons

The children of `parts.prev` and `parts.next` replace the labels on screen. The buttons keep `prevLabel` and `nextLabel` as their names.

```tsx
<ImageSphere
  label="Projects"
  prevLabel="Previous"
  nextLabel="Next"
  parts={{
    prev: { children: <PreviousIcon aria-hidden="true" /> },
    next: { children: <NextIcon aria-hidden="true" /> },
  }}
>
  {images}
</ImageSphere>
```

## Screen readers

A screen reader gets a list with every image, its title and its link. The one that faces is marked as current.

## Tuning

`--sui-image-sphere-gap` is the space between two images. `--sui-image-sphere-duration` is how long the sphere takes to bring an image to the front. `--sui-image-sphere-back` is how opaque the images behind are, seen through the gaps: 0 hides them.

The sphere is as wide as its container, and as high as it is wide. Give the root the width you want.

```css
.projects {
  --sui-image-sphere-gap: 24px;
  --sui-image-sphere-back: 0;
  inline-size: 32rem;
  max-inline-size: 100%;
}
```

## What it costs

It draws only while it turns. Each image is copied to the graphics card at the size it is shown, not at the size of its file.

## Reduced motion, print, no WebGL and before the code runs

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, in print, in a browser without WebGL 2, and before the code runs, the images are a plain list that wraps, with their titles and links, without the two buttons. `--sui-image-sphere-width` is how wide an image is in that list. `data-motion="full"` turns the motion back on against the system preference.

## Reference

```props image-sphere
```
