/** Browsers can show films, but not make them smaller. For trying things out only. */
export const LONGEST_S = 20;
export interface PickedFilm {
  uri: string;
  width: number;
  height: number;
  ms: number;
}
export const chooseFilm = async (): Promise<PickedFilm | 'long' | undefined> => undefined;
export const firstPicture = async (_: PickedFilm): Promise<string | undefined> => undefined;
export const makeReady = async (f: PickedFilm): Promise<{ uri: string; width: number; height: number }> => ({ uri: f.uri, width: f.width, height: f.height });
