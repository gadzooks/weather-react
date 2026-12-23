// CamsWithPasses.tsx
// A region's cameras with its mountain passes: one short line per pass on
// top (a tap jumps down), the cameras, then the full pass reports. The
// cameras stay near the top of the screen; the details are one tap away.

import type { Webcam } from '../../../model/webcams';
import PassConditions from '../passes/PassConditions';
import Webcams from './Webcams';

interface CamsWithPassesProps {
  cams: Webcam[];
  /** WSDOT pass ids, in the order to show them */
  passIds: number[];
}

function CamsWithPasses({ cams, passIds }: CamsWithPassesProps) {
  return (
    <>
      <PassConditions passIds={passIds} variant='summary' />
      <Webcams cams={cams} />
      <PassConditions passIds={passIds} title='Pass reports' />
    </>
  );
}

export default CamsWithPasses;
