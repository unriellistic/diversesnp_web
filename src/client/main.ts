import * as d3 from "d3";

import { hueToRGB, centroidAngle, separateHues } from "./colors";

// #region dropdowns setup
// allow user to scroll on the dropdowns (minor UX improvement)
const scrollDropdown = (select: HTMLSelectElement, event: WheelEvent) => {
  event.stopPropagation();
  event.preventDefault();
  if (event.deltaY > 0) {
    select.selectedIndex = (select.selectedIndex + 1) % select.options.length;
  } else if (event.deltaY < 0) {
    select.selectedIndex = (select.selectedIndex - 1 + select.options.length) % select.options.length;
  }
  select.dispatchEvent(new Event("change"));
};
const dimXSelect = document.getElementById("x_axis") as HTMLSelectElement;
const dimYSelect = document.getElementById("y_axis") as HTMLSelectElement;
const subsetSelect = document.getElementById("subset") as HTMLSelectElement;
const colorTypeSelect = document.getElementById("color_type") as HTMLSelectElement;
dimXSelect.addEventListener("wheel", (event) => scrollDropdown(dimXSelect, event));
dimYSelect.addEventListener("wheel", (event) => scrollDropdown(dimYSelect, event));
subsetSelect.addEventListener("wheel", (event) => scrollDropdown(subsetSelect, event));
colorTypeSelect.addEventListener("wheel", (event) => scrollDropdown(colorTypeSelect, event));
var activeDimX = +dimXSelect.value;
var activeDimY = +dimYSelect.value;
var activeSubset = subsetSelect.value;
// #endregion


// #region fetching data and setup
const pop_desc_raw = await (await fetch("/api/pop_desc")).json() as Record<string, string>[];
const popToName = Object.fromEntries(pop_desc_raw.map(entry => [entry.pop_id, entry.pop_name]));
const superPopToName = {
  AMR: "Americas",
  EUR: "Europe",
  AFR: "Africa",
  SAS: "South Asia",
  EAS: "East Asia"
} as Record<string, string>;
const popToSuperPop = Object.fromEntries(pop_desc_raw.map(entry => [entry.pop_id, entry.super_pop_id]));
const superPopToPops = Object.entries(popToSuperPop).reduce((acc, [pop, superPop]) => {
    if (!acc[superPop]) {
      acc[superPop] = [];
    }
    acc[superPop].push(pop);
    return acc;
  }, {} as Record<string, string[]>);


// get variation levels of each PC
const variation = await (await fetch("/api/variation"))
                  .json() as { subset: string, dim: number, value: number }[];


// chart setup
const chart_width = window.innerWidth;
const axis_width = 600;
const chart_height = 600;

const chart = d3.select("#chart")
                .append("svg").attr("width", chart_width).attr("height", chart_height)
                .append("g").attr("transform", "translate(50, 50)");

// grab the PCA data from the server
const response = await fetch("/api/data", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    sample_ids: ["*"], // get all samples
    dims: [0, 1, 2, 3],
  }),
});
const chart_data = await response.text();
const parsed_data = d3.csvParseRows(chart_data);

const data_subsets = {
  ALL: parsed_data.filter(d => d[3] === "ALL"),
  AMR: parsed_data.filter(d => d[3] === "AMR"),
  EUR: parsed_data.filter(d => d[3] === "EUR"),
  AFR: parsed_data.filter(d => d[3] === "AFR"),
  SAS: parsed_data.filter(d => d[3] === "SAS"),
  EAS: parsed_data.filter(d => d[3] === "EAS"),
} as Record<string, string[][]>;
// #endregion


// #region highlighting events
const highlightSuperPop = (superPop: string) => {
  const pops = superPopToPops[superPop];
  chart.selectAll(".dot")
       .transition("opacity")
       .duration(200)
       .attr("opacity", 0.1);

  chart.selectAll(".legend")
        .transition("opacity")
        .duration(200)
        .attr("opacity", 0.1);

  chart.selectAll("." + superPop)
       .transition("opacity")
       .duration(200)
       .attr("opacity", 1);

  chart.selectAll(".legend." + superPop)
        .transition("opacity")
        .duration(200)
        .attr("opacity", 1);

  for (const pop of pops) {
    chart.selectAll("." + pop)
         .transition("opacity")
         .duration(200)
         .attr("opacity", 1);
         
    chart.selectAll(".legend." + pop)
          .transition("opacity")
          .duration(200)
          .attr("opacity", 1);
  }
}

const highlightPop = (pop: string) => {
  const superPop = popToSuperPop[pop];
  chart.selectAll(".dot")
       .transition("opacity")
       .duration(200)
       .attr("opacity", 0.1);

  chart.selectAll(".legend")
        .transition("opacity")
        .duration(200)
        .attr("opacity", 0.1);

  chart.selectAll("." + pop)
       .transition("opacity")
       .duration(200)
       .attr("opacity", 1);
        
  chart.selectAll(".legend:is(." + pop + ",." + superPop + ")")
        .transition("opacity")
        .duration(200)
        .attr("opacity", 1);
  
}

const resetHighlight = () => {
  chart.selectAll(".dot")
       .transition("opacity")
       .duration(200)
       .attr("opacity", 1);

  chart.selectAll(".legend")
        .transition("opacity")
        .duration(200)
        .attr("opacity", 1);
}
// #endregion


// #region color setup
const superPopHues: Record<string, number> = {
  EUR: 0.1,
  AMR: 0.3,
  AFR: 0.5,
  SAS: 0.7,
  EAS: 0.9,
};
const superPopColors: Record<string, string> = Object.fromEntries(
  Object.entries(superPopHues).map(([superPop, hue]) => [superPop, hueToRGB(hue)])
);

const getPopColors = (dimX = activeDimX, dimY = activeDimY, subset = activeSubset) => {
  const overallCentroid = [
    d3.mean(data_subsets[subset], d => +d[dimX + 4]), // mean of x-axis dim
    d3.mean(data_subsets[subset], d => +d[dimY + 4]), // mean of y-axis dim
  ];
  const popCentroids = d3.rollups(
    data_subsets[subset],
    v => [
      d3.mean(v, d => +d[dimX + 4]), // mean of x-axis dim
      d3.mean(v, d => +d[dimY + 4]), // mean of y-axis dim
    ],
    d => d[1] // group by pop
  );
  const popHues = separateHues(Object.fromEntries(
    popCentroids.map(([pop, popCentroid]) => [
      pop,
      centroidAngle(overallCentroid as [number, number], popCentroid as [number, number]),
    ])
  ));
  const popColors = Object.fromEntries(
    Object.entries(popHues).map(([pop, hue]) => [pop, hueToRGB(hue)])
  );
  return popColors;
}

const setChartColoring = (colorBy: string, popColors: Record<string, string>, subset = activeSubset) => {
  if (colorBy === "super_pop") {
    chart.selectAll<SVGCircleElement, string[]>(".dot")
         .on("mouseover", (event, d) => highlightSuperPop(d[2]))
         .transition("colorChange")
         .duration(500)
         .attr("fill", d => superPopColors[d[2]]);
    chart.selectAll<SVGGElement, string>(".legend.superPopLegend")
         .select("circle")
         .transition("resize")
         .duration(500)
         .attr("r", 5);
    chart.selectAll<SVGGElement, string>(".legend.popLegend")
         .select("circle")
         .transition("resize")
         .duration(500)
         .attr("r", 0);
  } else if (colorBy === "pop") {
    chart.selectAll<SVGCircleElement, string[]>(".dot")
         .on("mouseover", (event, d) => highlightPop(d[1]))
         .transition("colorChange")
         .duration(500)
         .attr("fill", d => popColors[d[1]]);
    chart.selectAll<SVGGElement, string>(".legend.superPopLegend")
         .select("circle")
         .transition("resize")
         .duration(500)
         .attr("r", 0);
    chart.selectAll<SVGGElement, string>(".legend.popLegend")
         .select("circle")
         .transition("colorChange")
         .duration(500)
         .attr("fill", d => popColors[d])
         .attr("r", 5);

  }
}
// #endregion


// #region axis setup
// chart axes, set domain based on the retrieved data
var x = d3.scaleLinear()
  .domain(d3.extent(data_subsets[activeSubset], d => +d[activeDimX + 4]) as [number, number])
  .range([25, axis_width + 25]);
const xAxis = chart.append("g")
     .attr("transform", `translate(0, ${chart_height - 100})`)
     .call(d3.axisBottom(x));
     

var y = d3.scaleLinear()
  .domain(d3.extent(data_subsets[activeSubset], d => +d[activeDimY + 4]) as [number, number])
  .range([chart_height - 100, 0]);
  const yAxis = chart.append("g")
  .attr("transform", `translate(25, 0)`)
  .call(d3.axisLeft(y));
  
  
// function to get the variation percentage for a given subset and dimension
// truncate to 3 decimal places for readability
const getVariationPct = (dim: number, subset = activeSubset) => {
  const varValue = variation.find(v => v.subset === subset && v.dim === dim)?.value ?? 0;
  return (varValue * 100).toFixed(3);
};
  
// axis labels
const xLabel = chart.append("text")
                    .attr("x", axis_width / 2 + 25)
                    .attr("y", chart_height - 60)
                    .attr("text-anchor", "middle")
                    .style("fill", d3.select("label").style("color")) // match the text color to light/dark theme
                    .text(`PC${activeDimX + 1} (${getVariationPct(activeDimX)}% of total genetic variation)`);

const yLabel = chart.append("text")
                    .attr("x", -chart_height / 2 + 50)
                    .attr("y", -35)
                    .attr("text-anchor", "middle")
                    .attr("transform", "rotate(-90)")
                    .style("fill", d3.select("label").style("color")) // match the text color to light/dark theme
                    .text(`PC${activeDimY + 1} (${getVariationPct(activeDimY)}% of total genetic variation)`);
// #endregion



// #region zoom
var clip = chart.append("defs").append("SVG:clipPath")
                .attr("id", "clip")
                .append("SVG:rect")
                .attr("width", axis_width)
                .attr("height", chart_height - 100)
                .attr("x", 25)
                .attr("y", 0);

chart.append("rect")
      .attr("width", axis_width)
      .attr("height", chart_height - 100)
      .style("fill", "none")
      .style("pointer-events", "all")
      .attr("transform", "translate(0,0)")

var updateOnZoom = (event: any) => {
  const newX = event.transform.rescaleX(x);
  const newY = event.transform.rescaleY(y);
  
  xAxis.call(d3.axisBottom(newX));
  yAxis.call(d3.axisLeft(newY));

  chart.selectAll<SVGCircleElement, string[]>(".dot")
       .attr("cx", d => newX(+d[activeDimX + 4]))
       .attr("cy", d => newY(+d[activeDimY + 4]));
}
var zoom = d3.zoom<SVGGElement, unknown>()
  .scaleExtent([0.5, 20])  // Limit zoom scale
  .extent([[0, 0], [axis_width, chart_height - 100]])
  .on("zoom", updateOnZoom);
chart.call(zoom);
// #endregion



// #region initial data drawing
const scatter = chart.append("g").attr("clip-path", "url(#clip)");
const dotLayer = scatter.append("g");
const updateDots = (subset = activeSubset) => {
  const dots = dotLayer.selectAll<SVGCircleElement, string[]>("circle")
       .data(data_subsets[subset], d => d[0])
       .join(
        enter => enter.append("circle")
        .attr("cx", d => x(+d[activeDimX + 4]))
        .attr("cy", d => y(+d[activeDimY + 4]))
        .on("mouseleave", resetHighlight)
        .transition("enter")
        .duration(500)
        .attr("r", 2.5),
        update => update
        .transition("positionChange")
        .duration(500)
        .attr("r", 2.5)
        .attr("cx", d => x(+d[activeDimX + 4]))
        .attr("cy", d => y(+d[activeDimY + 4])),
        exit => exit.remove()
       )
       .attr("class", d => "dot " + d[1] + " " + d[2])
       .attr("data-sample", d => d[0]);
};
updateDots();
// #endregion


// #region subset manipulation
subsetSelect.addEventListener("change", (event) => {
  activeSubset = (event.target as HTMLSelectElement).value;
  if (activeSubset != "ALL") {
    // change coloring method to population and lock it
    colorTypeSelect.value = "pop";
    colorTypeSelect.disabled = true;
    colorTypeSelect.dispatchEvent(new Event("change"));
  } else {
    colorTypeSelect.disabled = false;
  }

  // update axis labels
  xLabel.text(`PC${activeDimX + 1} (${getVariationPct(activeDimX)}% of total genetic variation)`);
  yLabel.text(`PC${activeDimY + 1} (${getVariationPct(activeDimY)}% of total genetic variation)`);

  popColors = getPopColors();
  x.domain(d3.extent(data_subsets[activeSubset], d => +d[activeDimX + 4]) as [number, number]);
  y.domain(d3.extent(data_subsets[activeSubset], d => +d[activeDimY + 4]) as [number, number]);
  xAxis.transition("positionChange").duration(500).call(d3.axisBottom(x));
  yAxis.transition("positionChange").duration(500).call(d3.axisLeft(y));
  updateDots();
  setChartColoring("pop", popColors);
  // chart.call(zoom.transform, d3.zoomIdentity);
});
// #endregion



// #region PC manipulation
dimXSelect.addEventListener("change", async (event) => {
  activeDimX = parseInt((event.target as HTMLSelectElement).value);
  const popColors = getPopColors(activeDimX, activeDimY);
  setChartColoring(colorTypeSelect.value, popColors);

  // update axes
  xLabel.text(`PC${activeDimX + 1} (${getVariationPct(activeDimX)}% of total genetic variation)`);
  x.domain(d3.extent(data_subsets[activeSubset], d => +d[activeDimX + 4]) as [number, number]);
  xAxis.transition().duration(500).call(d3.axisBottom(x));

  // update points
  await chart.selectAll<SVGCircleElement, string[]>(".dot")
       .transition("positionChange")
       .duration(500)
       .attr("cx", d => x(+d[activeDimX + 4]))
       .attr("cy", d => y(+d[activeDimY + 4]))
       .end();

  // reset zoom
  chart.call(zoom.transform, d3.zoomIdentity);
});
dimYSelect.addEventListener("change", async (event) => {
  activeDimY = parseInt((event.target as HTMLSelectElement).value);
  const popColors = getPopColors(activeDimX, activeDimY);
  setChartColoring(colorTypeSelect.value, popColors);

  // update axes
  yLabel.text(`PC${activeDimY + 1} (${getVariationPct(activeDimY)}% of total genetic variation)`);
  y.domain(d3.extent(data_subsets[activeSubset], d => +d[activeDimY + 4]) as [number, number]);
  yAxis.transition().duration(500).call(d3.axisLeft(y));

  // update points
  await chart.selectAll<SVGCircleElement, string[]>(".dot")
       .transition("positionChange")
       .duration(500)
       .attr("cx", d => x(+d[activeDimX + 4]))
       .attr("cy", d => y(+d[activeDimY + 4]))
       .end();

  // reset zoom
  chart.call(zoom.transform, d3.zoomIdentity);
});
// #endregion



// set initial coloring
var popColors = getPopColors();
setChartColoring(colorTypeSelect.value, popColors);
colorTypeSelect.addEventListener("change", (event) => {
  const selectedColorType = (event.target as HTMLSelectElement).value;
  setChartColoring(selectedColorType, popColors);
});


// #region legends
var x_offset = 0;
var y_offset = 0;
for (const superPop in superPopToPops) {
  // check if we've hit the bottom of the chart and need to adjust the x_offset
  if (y_offset > chart_height - 200) {
    x_offset += 300;
    y_offset = 0;
  }
  const superPopLegend = chart.append("g")
       .data([superPop])
       .attr("class", "legend superPopLegend " + superPop)
       .attr("transform", `translate(${axis_width + 50 + x_offset}, ${y_offset})`)
       .on("mouseover", (event, d) => highlightSuperPop(superPop))
       .on("mouseleave", resetHighlight);
  
  // invisible hit area behind the circle and label
  superPopLegend.append("rect")
    .attr("y", -10)
    .attr("width", 55)   // wide enough to cover the longest label
    .attr("height", 20)
    .style("fill", "transparent");
      
  superPopLegend.append("circle")
        .attr("cx", 10)
        .attr("r", 5)
        .attr("fill", d => superPopColors[d]);
  
  superPopLegend.append("text")
      .attr("x", 20)
      .attr("dy", 6)
      .style("fill", d3.select("label").style("color")) // match the text color to light/dark theme
      .style("font-size", "18px")
      .style("font-weight", "bold")
      .text(d => superPopToName[d])
      .attr("text-anchor", "left");
  
  y_offset += 30;

  for (const pop of superPopToPops[superPop]) {
    const popLegend = chart.append("g")
      .data([pop])
      .attr("class", "legend popLegend " + pop)
      .attr("transform", `translate(${axis_width + 50 + x_offset}, ${y_offset})`)
      .on("mouseover", (event, d) => highlightPop(pop))
      .on("mouseleave", resetHighlight);

    // invisible hit area behind the circle and label
    popLegend.append("rect")
      .attr("y", -10)
      .attr("width", 55)   // wide enough to cover the longest label
      .attr("height", 20)
      .style("fill", "transparent");

    popLegend.append("circle")
      .attr("cx", 10)
      .attr("r", 5)
      .attr("fill", d => popColors[d]);

    popLegend.append("text")
      .attr("x", 20)
      .attr("dy", 6)
      .style("fill", d3.select("label").style("color")) // match the text color to light/dark theme
      .style("font-size", "14px")
      .text(d => popToName[d])
      .attr("text-anchor", "left");

    y_offset += 25;
  }
  y_offset += 20;
}

// force update the chart coloring to show/hide relevant legends
setChartColoring(colorTypeSelect.value, popColors);
// #endregion