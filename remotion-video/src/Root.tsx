import "./index.css";
import { Composition } from "remotion";
import { AirLogoBuild } from "./AirLogoBuild";
import { AirRobotic } from "./AirRobotic";
import { BipedalOverlay } from "./BipedalOverlay";
import { LightLeak } from "./LightLeak";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="AirLogoBuild"
        component={AirLogoBuild}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="AirRobotic"
        component={AirRobotic}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="BipedalOverlay"
        component={BipedalOverlay}
        durationInFrames={582}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="LightLeak"
        component={LightLeak}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
