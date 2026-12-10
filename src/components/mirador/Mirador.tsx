"use client";

import { Component } from "react";
import mirador from "mirador";

class Mirador extends Component<MiradorProps> {
  private mountTimer?: ReturnType<typeof setTimeout>;
  private viewer?: ReturnType<typeof mirador.viewer>;

  componentDidMount() {
    // React's development mount replay must finish before Mirador creates its own root.
    this.mountTimer = setTimeout(() => {
      const { config, plugins } = this.props;
      this.viewer = mirador.viewer(config, plugins);
    }, 0);
  }

  componentWillUnmount() {
    clearTimeout(this.mountTimer);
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
