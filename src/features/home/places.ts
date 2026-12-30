/** Things on the Home page that somebody may be led to from elsewhere. */
import { router } from 'expo-router';

type Go = () => void;
let goTo: Go | undefined;
let wanted = false;

/** Home says how to get there as long as it is in front, and goes at once if somebody has asked for it in the meantime. */
export function onGlance(go: Go | undefined) {
  goTo = go;
  if (go && wanted) {
    wanted = false;
    go();
  }
}
/** To the two photos of today, from wherever one is. */
export function toGlance() {
  router.navigate('/');
  if (goTo) goTo();
  else wanted = true;
}
