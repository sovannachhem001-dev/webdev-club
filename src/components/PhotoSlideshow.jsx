import background1 from "../assets/images/background1.png";
import background2 from "../assets/images/background2.png";
import background3 from "../assets/images/background3.png";
import background4 from "../assets/images/background4.png";
import background5 from "../assets/images/background5.png";
import "./PhotoSlideshow.css";

const backgrounds = [
  background1,
  background2,
  background3,
  background4,
  background5,
];

function PhotoSlideshow() {
  return (
    <div className="photo-slideshow" aria-hidden="true">
      {backgrounds.map((image, index) => (
        <span
          className="photo-slideshow__slide"
          key={image}
          style={{
            "--slide-order": index,
            backgroundImage: `url("${image}")`,
          }}
        />
      ))}
    </div>
  );
}

export default PhotoSlideshow;
