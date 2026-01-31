import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Character, Relationship } from '../types';

interface RelationshipGraphProps {
  characters: Character[];
  relationships: Relationship[];
  onSelectCharacter?: (id: string | null) => void;
  selectedCharacterId?: string | null;
}

const RelationshipGraph: React.FC<RelationshipGraphProps> = ({ 
  characters, 
  relationships, 
  onSelectCharacter,
  selectedCharacterId 
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        });
      }
    };
    window.addEventListener('resize', updateSize);
    updateSize();
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (!svgRef.current || characters.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove(); // Clear previous

    const width = dimensions.width;
    const height = dimensions.height;

    // Filter data if a character is selected to emphasize relevant nodes? 
    // For now, we keep all nodes but dim unrelated ones.
    
    const nodes = characters.map(c => ({ ...c }));
    const links = relationships.map(r => ({ ...r, source: r.sourceId, target: r.targetId }));

    // Simulation
    const simulation = d3.forceSimulation(nodes as any)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(180))
      .force("charge", d3.forceManyBody().strength(-800))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collide", d3.forceCollide().radius(60));

    // Define markers (arrows)
    const defs = svg.append("defs");
    
    // Standard arrow
    defs.append("marker")
      .attr("id", "arrow-standard")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 38) // Distance from node center (radius + offset)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", "#cbd5e1");

    // Define patterns for avatars
    nodes.forEach(node => {
      if (node.avatarUrl) {
        defs.append("pattern")
          .attr("id", `avatar-${node.id}`)
          .attr("patternContentUnits", "objectBoundingBox")
          .attr("width", 1)
          .attr("height", 1)
          .append("image")
          .attr("xlink:href", node.avatarUrl)
          .attr("x", 0)
          .attr("y", 0)
          .attr("width", 1)
          .attr("height", 1)
          .attr("preserveAspectRatio", "xMidYMid slice");
      }
    });

    // Render Links
    const linkGroup = svg.append("g").attr("class", "links");
    const link = linkGroup.selectAll("g")
      .data(links)
      .enter().append("g");

    const linkPath = link.append("line")
      .attr("stroke", (d: any) => d.color || "#cbd5e1")
      .attr("stroke-width", 2)
      .attr("marker-end", "url(#arrow-standard)");
    
    // Link Label Background (for readability)
    link.append("rect")
      .attr("rx", 4)
      .attr("ry", 4)
      .attr("fill", "#f8fafc")
      .attr("opacity", 0.8);

    const linkLabel = link.append("text")
      .text((d: any) => d.label)
      .attr("font-size", 10)
      .attr("fill", (d: any) => d.color || "#64748b")
      .attr("text-anchor", "middle")
      .attr("font-weight", "bold")
      .style("pointer-events", "none");

    // Measure text to size background rects (simple approximation)
    link.each(function(d: any) {
      const text = d3.select(this).select("text");
      const bbox = (text.node() as SVGTextElement).getBBox();
      d3.select(this).select("rect")
        .attr("width", bbox.width + 8)
        .attr("height", bbox.height + 4);
    });

    // Render Nodes
    const nodeGroup = svg.append("g").attr("class", "nodes");
    const node = nodeGroup.selectAll("g")
      .data(nodes)
      .enter().append("g")
      .call(d3.drag<any, any>()
        .on("start", dragstarted)
        .on("drag", dragged)
        .on("end", dragended));

    // Node Circle
    node.append("circle")
      .attr("r", 30)
      .attr("fill", (d: any) => d.avatarUrl ? `url(#avatar-${d.id})` : (d.color || '#3b82f6'))
      .attr("stroke", (d: any) => selectedCharacterId === d.id ? "#000" : "#fff")
      .attr("stroke-width", (d: any) => selectedCharacterId === d.id ? 4 : 3)
      .attr("filter", "drop-shadow(0px 4px 6px rgba(0,0,0,0.1))")
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        event.stopPropagation();
        if (onSelectCharacter) onSelectCharacter(d.id === selectedCharacterId ? null : d.id);
      });

    // Node Label
    node.append("text")
      .text((d: any) => d.name)
      .attr("x", 0)
      .attr("y", 45)
      .attr("text-anchor", "middle")
      .attr("font-size", 12)
      .attr("font-weight", "bold")
      .attr("fill", "#1e293b")
      .style("pointer-events", "none")
      .style("text-shadow", "0 1px 2px rgba(255,255,255,0.8)");

    // Handle background click
    svg.on("click", () => {
      if (onSelectCharacter) onSelectCharacter(null);
    });

    // Ticker
    simulation.on("tick", () => {
      linkPath
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      // Position label in center
      link.selectAll("text")
        .attr("x", (d: any) => (d.source.x + d.target.x) / 2)
        .attr("y", (d: any) => (d.source.y + d.target.y) / 2 + 3); // subtle visual offset
      
      link.selectAll("rect")
        .attr("x", (d: any) => (d.source.x + d.target.x) / 2 - ((d3.select(link.nodes()[0]).select("rect").attr("width") as any) / 2)) // Approximate centering
        .attr("y", (d: any) => (d.source.y + d.target.y) / 2 - 6);

      node
        .attr("transform", (d: any) => `translate(${d.x},${d.y})`);
    });

    // Highlighting Logic
    if (selectedCharacterId) {
      // Dim everything
      linkPath.attr("stroke-opacity", 0.1);
      link.selectAll("text").attr("opacity", 0.1);
      link.selectAll("rect").attr("opacity", 0);
      node.attr("opacity", 0.2);

      // Highlight selected and neighbors
      const connectedLink = link.filter((d: any) => d.source.id === selectedCharacterId || d.target.id === selectedCharacterId);
      connectedLink.select("line")
        .attr("stroke-opacity", 1)
        .attr("stroke-width", 3);
        
      connectedLink.select("text").attr("opacity", 1);
      connectedLink.select("rect").attr("opacity", 0.9);
      
      const neighborIds = new Set([selectedCharacterId]);
      links.forEach((l: any) => {
        if (l.source.id === selectedCharacterId) neighborIds.add(l.target.id);
        if (l.target.id === selectedCharacterId) neighborIds.add(l.source.id);
      });

      node.filter((d: any) => neighborIds.has(d.id)).attr("opacity", 1);
    } else {
      linkPath.attr("stroke-opacity", 1);
      link.selectAll("text").attr("opacity", 1);
      link.selectAll("rect").attr("opacity", 0.8);
      node.attr("opacity", 1);
    }

    function dragstarted(event: any, d: any) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event: any, d: any) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event: any, d: any) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

  }, [characters, relationships, dimensions, selectedCharacterId]);

  return (
    <div ref={containerRef} className="w-full h-full bg-slate-50 relative overflow-hidden">
      <svg ref={svgRef} width="100%" height="100%" />
      {characters.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-400 pointer-events-none">
          <p>暂无角色数据，请先创建角色。</p>
        </div>
      )}
    </div>
  );
};

export default RelationshipGraph;
