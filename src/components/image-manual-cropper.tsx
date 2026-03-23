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
  
  // 4 corners of the quadrilateral (percentages 0-100)
  // Order: NW, NE, SE, SW
  const [points, setPoints] = useState<Point[]>([
    { x: 10, y: 10 },
    { x: 90, y: 10 },
    { x: 90, y: 90 },
    { x: 10, y: 90 }
  ]);
  
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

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

    // For the actual "crop", we take the bounding box of the 4 points
    // The AI will handle the perspective correction later during analysis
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

  // Draw the lines between points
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

        // Draw overlay shadow outside the polygon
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
        ctx.strokeStyle = '#10b981'; // Emerald-500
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
            <h3 className="text-sm font-bold uppercase tracking-widest text-emerald-400">Amorphic Crop</h3>
            <p className="text-[10px] text-muted-foreground">Match document corners</p>
        </div>
        <div className="flex gap-2">
            <Button variant="ghost" size="icon" onClick={resetPoints} className="h-8 w-8 text-white/60">
                <RotateCcw className="h-4 w-4" />
            </Button>
            <Button onClick={handleCrop} size="sm" className="bg-emerald-600 hover:bg-emerald-500 px-4">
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
            className="max-w-full max-h-[70vh] object-contain block"
            onDragStart={(e) => e.preventDefault()}
          />
          
          <canvas 
            ref={canvasRef} 
            className="absolute inset-0 pointer-events-none z-10" 
          />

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
                zIndex: 30,
                cursor: 'move'
              }}
              className={cn(
                "w-12 h-12 flex items-center justify-center group",
                activePointIndex === i ? "scale-125" : ""
              )}
            >
              <div className={cn(
                "w-6 h-6 rounded-full border-4 shadow-xl transition-all",
                activePointIndex === i 
                  ? "bg-emerald-400 border-white scale-110" 
                  : "bg-white border-emerald-600"
              )} />
              
              {/* Corner indicators */}
              <div className={cn(
                "absolute w-8 h-8 border-2 border-emerald-400/50 pointer-events-none transition-opacity",
                activePointIndex === i ? "opacity-100" : "opacity-0"
              )} />
            </div>
          ))}
        </div>
      </div>

      <div className="p-6 bg-emerald-950/20 text-center text-[11px] text-emerald-400/70 shrink-0 border-t border-emerald-900/30">
        Drag each circle to the exact corners of your certificate.
      </div>
    </div>
  );
}
