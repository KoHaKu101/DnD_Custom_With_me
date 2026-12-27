"use client";

import React from "react";
import { Compass, MapPin } from "lucide-react";
import {
  getMapNode,
  resolveLocationId,
  WORLD_MAP_NODES,
} from "@/lib/mapData";

interface WorldMapProps {
  currentAnchor: string;
  visitedLocations: string[];
  disabled: boolean;
  onTravel: (destinationName: string) => void;
}

export default function WorldMap({
  currentAnchor,
  visitedLocations,
  disabled,
  onTravel,
}: WorldMapProps) {
  const currentId = resolveLocationId(currentAnchor);
  const currentNode = getMapNode(currentId);
  const visitedSet = new Set([...visitedLocations, currentId]);

  // Build unique edges
  const edges: Array<{ from: string; to: string }> = [];
  const seen = new Set<string>();
  for (const node of WORLD_MAP_NODES) {
    for (const neighbor of node.neighbors) {
      const key = [node.id, neighbor].sort().join("--");
      if (!seen.has(key)) {
        seen.add(key);
        edges.push({ from: node.id, to: neighbor });
      }
    }
  }

  return (
    <div className="rounded-2xl border border-amber-500/25 bg-[#0f0d16] p-3.5 shadow-inner">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
          <Compass className="w-4 h-4 text-amber-400" />
          แผนที่หุบเขาหมอกทมิฬ (Obsidian Fog Valley)
        </div>
        <span className="text-[11px] text-stone-400">
          คลิกจุดเชื่อมต่อที่เรืองแสงเพื่อเดินทาง
        </span>
      </div>

      <div className="relative w-full h-64 sm:h-80 lg:h-[360px] rounded-xl border border-stone-800/90 bg-[radial-gradient(circle_at_center,#1e182d_0%,#0b0911_80%)] overflow-hidden">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
        >
          {/* Subtle topographic grid lines */}
          <defs>
            <pattern
              id="map-grid"
              width="10"
              height="10"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 10 0 L 0 0 0 10"
                fill="none"
                stroke="rgba(212,175,55,0.06)"
                strokeWidth="0.3"
              />
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#map-grid)" />

          {/* Connecting Roads */}
          {edges.map(({ from, to }) => {
            const a = getMapNode(from);
            const b = getMapNode(to);
            const isAdjacentToCurrent =
              from === currentId || to === currentId;
            const bothVisited = visitedSet.has(from) && visitedSet.has(to);

            return (
              <line
                key={`${from}-${to}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={
                  isAdjacentToCurrent
                    ? "rgba(245, 158, 11, 0.65)"
                    : bothVisited
                    ? "rgba(212, 175, 55, 0.35)"
                    : "rgba(120, 113, 108, 0.35)"
                }
                strokeWidth={isAdjacentToCurrent ? "0.7" : "0.45"}
                strokeDasharray={bothVisited ? undefined : "1.8 1.5"}
              />
            );
          })}
        </svg>

        {/* Interactive Location Nodes */}
        {WORLD_MAP_NODES.map((node) => {
          const isCurrent = node.id === currentId;
          const isAdjacent = currentNode.neighbors.includes(node.id);
          const isVisited = visitedSet.has(node.id);
          const canTravel = isAdjacent && !disabled;

          return (
            <button
              key={node.id}
              type="button"
              disabled={!canTravel}
              onClick={() => {
                if (canTravel) {
                  onTravel(`${node.nameTh} (${node.nameEn})`);
                }
              }}
              title={`${node.nameTh}: ${node.description}${
                isAdjacent ? " (คลิกเพื่อเดินทาง)" : ""
              }`}
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group transition ${
                canTravel ? "cursor-pointer" : "cursor-default"
              }`}
            >
              <span
                className={`relative flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full border text-[10px] font-bold transition ${
                  isCurrent
                    ? "border-amber-300 bg-amber-500 text-stone-950 shadow-[0_0_16px_rgba(245,158,11,0.8)] scale-110"
                    : isAdjacent
                    ? "border-amber-400/80 bg-[#231d33] text-amber-200 hover:bg-amber-500/30 hover:scale-110 shadow-[0_0_10px_rgba(245,158,11,0.3)]"
                    : isVisited
                    ? "border-stone-500 bg-[#1a1724] text-stone-200"
                    : "border-stone-700 bg-[#110f18] text-stone-500"
                }`}
              >
                {isCurrent ? (
                  <MapPin className="w-3.5 h-3.5" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-current" />
                )}
              </span>
              <span
                className={`mt-1 px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap font-medium border ${
                  isCurrent
                    ? "bg-amber-950/90 border-amber-400/50 text-amber-200 font-bold"
                    : isAdjacent
                    ? "bg-[#161321]/95 border-amber-500/30 text-stone-200 group-hover:text-amber-200"
                    : "bg-[#0d0b14]/85 border-stone-800 text-stone-400"
                }`}
              >
                {node.nameTh}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
