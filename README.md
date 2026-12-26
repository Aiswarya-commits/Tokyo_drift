# Tokyo Drift website

Plain HTML, CSS and JavaScript. There is no build step.

- `index.html` page text and sections
- `style.css` colours, fonts and layout
- `products.js` car names, prices, scales and paints (edit this one for your catalogue)
- `film.js` the scroll film
- `cars.js` the 3D car models
- `shop.js` turntable, collection and cart
- `hd/`, `uhd/` the 96 video frames in Full HD and 4K
- `hero.webp`, `mask.png` the opening image and the cut-out that puts the title behind the car
- `fonts/` the brand fonts

## Run it on your computer
Opening `index.html` by double-click will not load the video frames. Start a small server in this folder:

    npx serve

or use the Live Server extension in VS Code.

## Put it on Vercel
Push these files to the top level of a GitHub repository, import it in Vercel, choose "Other" as the framework, and leave the build command empty.
