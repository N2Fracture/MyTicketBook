'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Check, X, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Point {
  x: number;
  y: number;
}

interface ImageManualCropperProps {
  imageSrc: string;
  onCropComplete: (croppedImage: string) => void;
  onCancel: () => void;
}

export default function ImageManualCropper({ 
  imageSrc, 
  onCropComplete, 
  onCancel, 
}: ImageManualCropperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const magnifierCanvasRef = useRef<HTMLCanvasElement>(null);
  
  // NW, NE, SE, SW (percentages 0-100)
  const [points, setPoints] = useState<Point[]>([
    { x: 10, y: 10 },
    { x: 90, y: 10 },
    { x: 90, y: 90 },
    { x: 10, y: 90 }
  ]);
  
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [magnifierPos, setMagnifierPos] = useState({ x: 0, y: 0 });

  const resetPoints = useCallback(() => {
    setPoints([
      { x: 15, y: 15 },
      { x: 85, y: 15 },
      { x: 85, y: 85 },
      { x: 15, y: 85 }
    ]);
  }, []);

  const handlePointerDown = (index: number, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActivePointIndex(index);
    setIsDragging(true);
    if (e.target && 'setPointerCapture' in e.target) {
        (e.target as any).setPointerCapture(e.pointerId);
    }
  };

  const updateMagnifier = useCallback((xPercent: number, yPercent: number) => {
    const image = imageRef.current;
    const magCanvas = magnifierCanvasRef.current;
    if (!image || !magCanvas) return;

    const ctx = magCanvas.getContext('2d');
    if (!ctx) return;

    const zoom = 2.5;
    const size = 100; // Magnifier size in px
    magCanvas.width = size;
    magCanvas.height = size;

    const sourceX = (xPercent / 100) * image.naturalWidth;
    const sourceY = (yPercent / 100) * image.naturalHeight;
    const sourceW = size / zoom;
    const sourceH = size / zoom;

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(
      image,
      sourceX - sourceW / 2,
      sourceY - sourceH / 2,
      sourceW,
      sourceH,
      0,
      0,
      size,
      size
    );

    // Add a crosshair to the center of the magnifier
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
    ctx.stroke();
  }, []);

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || activePointIndex === null || !containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    setPoints(prev => {
      const next = [...prev];
      next[activePointIndex] = { x, y };
      return next;
    });

    // Update magnifier position (offset from finger to avoid occlusion)
    setMagnifierPos({ x: e.clientX - rect.left, y: e.clientY - rect.top - 100 });
    updateMagnifier(x, y);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    setActivePointIndex(null);
    if (e.target && 'releasePointerCapture' in e.target) {
        (e.target as any).releasePointerCapture(e.pointerId);
    }
  };

  const handleCrop = () => {
    const image = imageRef.current;
    if (!image) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const minX = Math.min(...points.map(p => p.x));
    const maxX = Math.max(...points.map(p => p.x));
    const minY = Math.min(...points.map(p => p.y));
    const maxY = Math.max(...points.map(p => p.y));

    const sourceX = (minX / 100) * image.naturalWidth;
    const sourceY = (minY / 100) * image.naturalHeight;
    const sourceWidth = ((maxX - minX) / 100) * image.naturalWidth;
    const sourceHeight = ((maxY - minY) / 100) * image.naturalHeight;

    canvas.width = sourceWidth;
    canvas.height = sourceHeight;

    ctx.drawImage(
      image,
      sourceX, sourceY, sourceWidth, sourceHeight,
      0, 0, sourceWidth, sourceHeight
    );

    onCropComplete(canvas.toDataURL('image/webp', 0.9));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !containerRef.current) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateCanvas = () => {
        const rect = containerRef.current!.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw overlay shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(canvas.width, 0);
        ctx.lineTo(canvas.width, canvas.height);
        ctx.lineTo(0, canvas.height);
        ctx.closePath();

        // Cut out the polygon
        ctx.moveTo(points[0].x * canvas.width / 100, points[0].y * canvas.height / 100);
        ctx.lineTo(points[1].x * canvas.width / 100, points[1].y * canvas.height / 100);
        ctx.lineTo(points[2].x * canvas.width / 100, points[2].y * canvas.height / 100);
        ctx.lineTo(points[3].x * canvas.width / 100, points[3].y * canvas.height / 100);
        ctx.closePath();
        ctx.fill('evenodd');

        // Draw borders
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(points[0].x * canvas.width / 100, points[0].y * canvas.height / 100);
        points.forEach((p, i) => {
            if (i === 0) return;
            ctx.lineTo(p.x * canvas.width / 100, p.y * canvas.height / 100);
        });
        ctx.closePath();
        ctx.stroke();
    };

    updateCanvas();
    window.addEventListener('resize', updateCanvas);
    return () => window.removeEventListener('resize', updateCanvas);
  }, [points]);

  return (
    <div className="flex flex-col h-full bg-black text-white select-none">
      <div className="flex items-center justify-between p-4 bg-background/10 backdrop-blur-md border-b border-white/10 shrink-0 z-50">
        <Button variant="ghost" size="icon" onClick={onCancel}>
          <X className="h-6 w-6" />
        </Button>
        <div className="flex flex-col items-center">
            <h3 className="text-sm font-bold uppercase tracking-widest text-emerald-400">Match Corners</h3>
            <p className="text-[10px] text-muted-foreground">AI will straighten automatically</p>
        </div>
        <div className="flex gap-2">
            <Button variant="ghost" size="icon" onClick={resetPoints} className="h-8 w-8 text-white/60">
                <RotateCcw className="h-4 w-4" />
            </Button>
            <Button onClick={handleCrop} size="sm" className="bg-emerald-600 hover:bg-emerald-500 px-4 shadow-lg shadow-emerald-900/20">
                <Check className="mr-1 h-4 w-4" /> Done
            </Button>
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden bg-slate-950 flex items-center justify-center p-4">
        <div ref={containerRef} className="relative inline-block touch-none max-w-full max-h-full">
          <img 
            ref={imageRef}
            src={imageSrc} 
            alt="To crop" 
            className="max-w-full max-h-[75vh] object-contain block"
            onDragStart={(e) => e.preventDefault()}
          />
          
          <canvas 
            ref={canvasRef} 
            className="absolute inset-0 pointer-events-none z-10" 
          />

          {/* Magnifier Loupe */}
          {activePointIndex !== null && (
            <div 
              className="absolute z-50 pointer-events-none transform -translate-x-1/2 -translate-y-full mb-8"
              style={{ left: magnifierPos.x, top: magnifierPos.y }}
            >
              <div className="w-[100px] h-[100px] rounded-full border-4 border-emerald-400 overflow-hidden shadow-2xl bg-black">
                <canvas ref={magnifierCanvasRef} className="w-full h-full" />
              </div>
              <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[12px] border-t-emerald-400" />
            </div>
          )}

          {points.map((p, i) => (
            <div
              key={i}
              onPointerDown={(e) => handlePointerDown(i, e)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{
                position: 'absolute',
                top: `${p.y}%`,
                left: `${p.x}%`,
                transform: 'translate(-50%, -50%)',
                zIndex: 40,
                cursor: 'move'
              }}
              className={cn(
                "w-12 h-12 flex items-center justify-center group",
                activePointIndex === i ? "scale-110" : ""
              )}
            >
              <div className={cn(
                "w-6 h-6 rounded-full border-2 shadow-lg transition-all",
                activePointIndex === i 
                  ? "bg-emerald-400 border-white scale-125 shadow-emerald-400/50" 
                  : "bg-white border-emerald-600"
              )} />
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 bg-emerald-950/20 text-center text-[10px] text-emerald-400/70 shrink-0 border-t border-emerald-900/30">
        Tip: A loupe will appear above your finger to help with precision.
      </div>
    </div>
  );
}
