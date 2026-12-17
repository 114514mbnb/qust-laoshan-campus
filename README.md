# 青岛科技大学 · 崂山校区数字漫游

基于 Three.js 的非官方校园可视化项目。在空中俯瞰崂山校区，搜索图书馆、教学楼和校门，或降落到校园道路上，以行人视角探索。

**[在线漫游](https://114514mbnb.github.io/qust-laoshan-campus/)** · **[下载离线版 ZIP](https://github.com/114514mbnb/qust-laoshan-campus/releases/latest/download/qust-campus.zip)** · [版本记录](https://github.com/114514mbnb/qust-laoshan-campus/releases)

![校园鸟瞰](preview/home.jpg)

## 第一次使用

解压 ZIP，用支持 WebGL 2 的 Chrome 或 Edge 打开 **campus.html**。材质、地形和程序都在文件里，可以断网运行。无需安装开发工具。

1. 鼠标拖动旋转、右键平移、滚轮缩放。按 **/** 搜索“图书馆”，回车定位。
2. 按 **F** 进入漫游，拖动鼠标环视。按 **G** 在附近道路落地或升空。
3. **WASD** 移动，**Q / E** 降低或升高，左 **Shift** 加速。按 **Esc** 退出漫游，**R** 回到全景。
4. 触屏可用单指旋转、双指平移或缩放。进入漫游后长按方向按钮移动。

![道路步行视角](preview/walk.jpg)

## 从源码构建

使用 Node.js 22 和 npm，在仓库根目录运行：

    npm ci
    npm run build

输出为 campus.html。发布到 GitHub Pages 时执行 npm run build -- --pages，将更新后的 docs/index.html 提交到 main 分支。仓库已包含构建所需数据和材质。安装 Chrome 后可运行 npm test，使用 Playwright 离线检查漫游、落地、视角切换、地点搜索与手机布局，截图保存在 preview/。

| 文件 | 用途 |
| --- | --- |
| twin/scene.js | 生成地形、建筑、树木与光照 |
| twin/main.js | 相机控制、搜索、图层与漫游 |
| twin/view.html、view.css | 页面结构和样式 |
| data/campus.js | 校园要素与等高线，局部投影坐标以米为单位 |
| data/terrain.json | 201 × 185 高程网格，间距 6 米，高程单位分米 |
| tools/packTwin.cjs | 将脚本、样式和纹理打包到单文件 |

## 数据与许可

本项目只展示室外场景，不是学校官方地图。楼高、立面、远山和植被为模拟效果，校门与道路不代表当前通行状态。地形由约 15 米间隔的原始采样插值而来，不用于测绘。

- 项目原创代码采用 [MIT](LICENSE)。第三方数据和素材保留各自许可。Three.js 的 MIT 声明内嵌在构建产物中。
- 校园矢量数据库：[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，基于 way 372416289 等要素整理，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。楼名与点位经过人工整理。
- 高程及等高线：[Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)，Terrarium 13/6837/3213，2026-12-17。GMTED2010、SRTM 来自 USGS，ETOPO1 来自 NOAA。[来源说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- Poly Haven（CC0）：[天空](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[草地](https://polyhaven.com/a/grass_path_2)、[山地](https://polyhaven.com/a/aerial_grass_rock)、[沥青](https://polyhaven.com/a/asphalt_02)。

欢迎通过 Issues 提交楼名、位置或渲染问题。请附地点名称和截图，方便复现。
