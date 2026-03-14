'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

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
  
  // Crop area state (percentages of the image dimensions)
  const [crop, setCrop] = useState({ x: 10, y: 10, width: 80, height: 60 });
  const [isInteracting, setIsInteracting] = useState(false);
  const interactionType = useRef<'move' | 'nw' | 'ne' | 'sw' | 'se' | null>(null);
  const startPos = useRef({ x: 0, y: 0, crop: { x: 0, y: 0, w: 0, h: 0 } });

  const resetCrop = useCallback(() => {
    setCrop({ x: 10, y: 10, width: 80, height: 80 });
  }, []);

  useEffect(() => {
    resetCrop();
  }, [resetCrop]);

  const handleInteractionStart = (type: 'move' | 'nw' | 'ne' | 'sw' | 'se', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsInteracting(true);
    interactionType.current = type;
    startPos.current = { 
      x: e.clientX, 
      y: e.clientY, 
      crop: { x: crop.x, y: crop.y, w: crop.width, h: crop.height } 
    };
    
    if (e.target && 'setPointerCapture' in e.target) {
        (e.target as any).setPointerCapture(e.pointerId);
    }
  };

  const handleInteractionMove = (e: React.PointerEvent) => {
    if (!isInteracting || !interactionType.current || !containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const deltaX = ((e.clientX - startPos.current.x) / rect.width) * 100;
    const deltaY = ((e.clientY - startPos.current.y) / rect.height) * 100;
    const s = startPos.current.crop;

    setCrop(prev => {
      let nX = prev.x;
      let nY = prev.y;
      let nW = prev.width;
      let nH = prev.height;

      if (interactionType.current === 'move') {
        nX = Math.max(0, Math.min(s.x + deltaX, 100 - s.w));
        nY = Math.max(0, Math.min(s.y + deltaY, 100 - s.h));
        return { ...prev, x: nX, y: nY };
      }

      if (interactionType.current === 'nw') {
        nX = Math.max(0, Math.min(s.x + deltaX, s.x + s.w - 10));
        nY = Math.max(0, Math.min(s.y + deltaY, s.y + s.h - 10));
        nW = s.w - (nX - s.x);
        nH = s.h - (nY - s.y);
      } else if (interactionType.current === 'ne') {
        nW = Math.max(10, Math.min(s.w + deltaX, 100 - s.x));
        nY = Math.max(0, Math.min(s.y + deltaY, s.y + s.h - 10));
        nH = s.h - (nY - s.y);
      } else if (interactionType.current === 'sw') {
        nX = Math.max(0, Math.min(s.x + deltaX, s.x + s.w - 10));
        nW = s.w - (nX - s.x);
        nH = Math.max(10, Math.min(s.h + deltaY, 100 - s.y));
      } else if (interactionType.current === 'se') {
        nW = Math.max(10, Math.min(s.w + deltaX, 100 - s.x));
        nH = Math.max(10, Math.min(s.h + deltaY, 100 - s.y));
      }

      // Safety checks for boundary
      if (nX + nW > 100) nW = 100 - nX;
      if (nY + nH > 100) nH = 100 - nY;
      if (nX < 0) nX = 0;
      if (nY < 0) nY = 0;

      return { x: nX, y: nY, width: nW, height: nH };
    });
  };

  const handleInteractionEnd = (e: React.PointerEvent) => {
    setIsInteracting(false);
    interactionType.current = null;
    if (e.target && 'releasePointerCapture' in e.target) {
        (e.target as any).releasePointerCapture(e.pointerId);
    }
  };

  const handleCrop = () => {
    const image = imageRef.current;
    if (!image) return;

    const canvas = document.createElement('canvas');
    const scaleX = image.naturalWidth / 100;
    const scaleY = image.naturalHeight / 100;

    canvas.width = crop.width * scaleX;
    canvas.height = crop.height * scaleY;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(
      image,
      crop.x * scaleX,
      crop.y * scaleY,
      crop.width * scaleX,
      crop.height * scaleY,
      0,
      0,
      canvas.width,
      canvas.height
    );

    onCropComplete(canvas.toDataURL('image/webp', 0.9));
  };

  return (
    <div className="flex flex-col h-full bg-black text-white select-none">
      <div className="flex items-center justify-between p-4 bg-background/10 backdrop-blur-md border-b border-white/10 shrink-0 z-50">
        <Button variant="ghost" size="icon" onClick={onCancel}>
          <X className="h-6 w-6" />
        </Button>
        <h3 className="text-sm font-medium">Crop Certificate</h3>
        <Button onClick={handleCrop} size="sm" className="bg-primary hover:bg-primary/90 px-4">
          <Check className="mr-1 h-4 w-4" /> Done
        </Button>
      </div>

      <div className="flex-1 relative overflow-hidden bg-slate-950 flex items-center justify-center p-4">
        <div ref={containerRef} className="relative inline-block touch-none">
          <img 
            ref={imageRef}
            src={imageSrc} 
            alt="To crop" 
            className="max-w-full max-h-[65vh] object-contain block"
            onDragStart={(e) => e.preventDefault()}
          />
          
          <div className="absolute inset-0 pointer-events-none z-10">
            <div className="absolute bg-black/60 top-0 left-0 w-full" style={{ height: `${crop.y}%` }} />
            <div className="absolute bg-black/60 bottom-0 left-0 w-full" style={{ height: `${100 - crop.y - crop.height}%` }} />
            <div className="absolute bg-black/60 left-0" style={{ top: `${crop.y}%`, height: `${crop.height}%`, width: `${crop.x}%` }} />
            <div className="absolute bg-black/60 right-0" style={{ top: `${crop.y}%`, height: `${crop.height}%`, width: `${100 - crop.x - crop.width}%` }} />
          </div>

          <div 
            onPointerDown={(e) => handleInteractionStart('move', e)}
            onPointerMove={handleInteractionMove}
            onPointerUp={handleInteractionEnd}
            style={{
              position: 'absolute',
              top: `${crop.y}%`,
              left: `${crop.x}%`,
              width: `${crop.width}%`,
              height: `${crop.height}%`,
              cursor: 'move',
              zIndex: 20
            }}
            className="border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
          >
            <div className={cn(
              "absolute inset-0 grid grid-cols-3 grid-rows-3 transition-opacity duration-200 pointer-events-none",
              isInteracting ? "opacity-60" : "opacity-20"
            )}>
              <div className="border-r border-b border-white/40" />
              <div className="border-r border-b border-white/40" />
              <div className="border-b border-white/40" />
              <div className="border-r border-b border-white/40" />
              <div className="border-r border-b border-white/40" />
              <div className="border-b border-white/40" />
              <div className="border-r border-white/40" />
              <div className="border-r border-white/40" />
              <div />
            </div>

            <div 
              onPointerDown={(e) => handleInteractionStart('nw', e)}
              className="absolute -top-4 -left-4 w-10 h-10 flex items-center justify-center cursor-nw-resize z-30" 
            >
              <div className="w-5 h-5 border-t-4 border-l-4 border-white" />
            </div>
            <div 
              onPointerDown={(e) => handleInteractionStart('ne', e)}
              className="absolute -top-4 -right-4 w-10 h-10 flex items-center justify-center cursor-ne-resize z-30" 
            >
              <div className="w-5 h-5 border-t-4 border-r-4 border-white" />
            </div>
            <div 
              onPointerDown={(e) => handleInteractionStart('sw', e)}
              className="absolute -bottom-4 -left-4 w-10 h-10 flex items-center justify-center cursor-sw-resize z-30" 
            >
              <div className="w-5 h-5 border-b-4 border-l-4 border-white" />
            </div>
            <div 
              onPointerDown={(e) => handleInteractionStart('se', e)}
              className="absolute -bottom-4 -right-4 w-10 h-10 flex items-center justify-center cursor-se-resize z-30" 
            >
              <div className="w-5 h-5 border-b-4 border-r-4 border-white" />
            </div>
          </div>
        </div>
      </div>

      <div className="p-6 bg-black/80 text-center text-xs text-slate-400 shrink-0">
        Adjust the handles to select the certificate area.
      </div>
    </div>
  );
}
