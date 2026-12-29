"use client";

import { Component } from "react";
import mirador from "mirador";
import { setCanvas } from "mirador/dist/es/src/state/actions";
import {
  getCanvases,
  getWindow,
  getWindowIds,
} from "mirador/dist/es/src/state/selectors";

type Props = MiradorProps & { pdfActive?: boolean };

class Mirador extends Component<Props> {
  private mountTimer?: ReturnType<typeof setTimeout>;
  private viewer?: ReturnType<typeof mirador.viewer>;
  private cancelCanvasSync?: () => void;

  componentDidMount() {
    // React's development mount replay must finish before Mirador creates its own root.
    this.mountTimer = setTimeout(() => {
      const { config, plugins } = this.props;
      this.viewer = mirador.viewer(config, plugins);
    }, 0);
  }

  componentDidUpdate(previous: Props) {
    const { config, pdfActive } = this.props;
    const canvasId = config.windows[0].canvasId;
    if (
      pdfActive === previous.pdfActive &&
      canvasId === previous.config.windows[0].canvasId
    ) {
      return;
    }

    this.cancelCanvasSync?.();
    this.cancelCanvasSync = undefined;
    const store = this.viewer?.store;
    if (!pdfActive || !store) return;

    const syncWhenReady = () => {
      const state = store.getState();
      const windowId = getWindowIds(state)[0];
      if (!windowId) return;

      const viewerWindow = getWindow(state, { windowId });
      if (!viewerWindow?.visibleCanvases?.length) return;

      const canvases = getCanvases(state, { windowId });
      const target = canvases.find((canvas) => canvas.id === canvasId) ?? canvases[0];
      if (!target) return;

      unsubscribe();
      // A store subscriber can run before Mirador's canvas initialization saga finishes.
      queueMicrotask(() => {
        if (this.cancelCanvasSync !== unsubscribe) return;
        this.cancelCanvasSync = undefined;
        store.dispatch(
          setCanvas(windowId, target.id, undefined, {
            preserveViewport: target.id === viewerWindow.canvasId,
          })
        );
      });
    };

    const unsubscribe = store.subscribe(syncWhenReady);
    this.cancelCanvasSync = unsubscribe;
    syncWhenReady();
  }

  componentWillUnmount() {
    clearTimeout(this.mountTimer);
    this.cancelCanvasSync?.();
    this.cancelCanvasSync = undefined;
    const viewer = this.viewer;
    this.viewer = undefined;
    // Unmount the nested root after React finishes the parent tree's commit.
    if (viewer) setTimeout(() => viewer.unmount(), 0);
  }

  render() {
    const { config } = this.props;
    return <div id={config.id} />;
  }
}

export default Mirador;
