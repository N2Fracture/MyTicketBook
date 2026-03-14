'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Check, X, RectangleHorizontal, RectangleVertical, Maximize2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ImageManualCropperProps {
  imageSrc: string;
  onCropComplete: (croppedImage: string) => void;
  onCancel: () => void;
  initialAspectRatio?: 'card' | 'page' | 'free';
}

export default function ImageManualCropper({ 
  imageSrc, 
  onCropComplete, 
  onCancel, 
  initialAspectRatio = 'free' 
}: ImageManualCropperProps) {
  const [aspectMode, setAspectMode] = useState<'card' | 'page' | 'free'>(initialAspectRatio);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  
  // Crop area state (percentages of the image dimensions)
  const [crop, setCrop] = useState({ x: 10, y: 10, width: 80, height: 60 });
  const [isDragging, setIsDragging] = useState(false);

  // Initialize or reset crop based on aspect ratio
  const resetCrop = useCallback((mode: 'card' | 'page' | 'free') => {
    if (mode === 'card') {
      const width = 80;
      const height = width / 1.6;
      setCrop({ x: 10, y: (100 - height) / 2, width, height });
    } else if (mode === 'page') {
      const height = 80;
      const width = height / 1.4;
      setCrop({ x: (100 - width) / 2, y: 10, width, height });
    } else {
      setCrop({ x: 10, y: 10, width: 80, height: 80 });
    }
  }, []);

  useEffect(() => {
    resetCrop(aspectMode);
  }, [aspectMode, resetCrop]);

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

  const handleMove = (e: any, info: any) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    
    setCrop(prev => {
      let newX = prev.x + (info.delta.x / rect.width) * 100;
      let newY = prev.y + (info.delta.y / rect.height) * 100;
      
      newX = Math.max(0, Math.min(newX, 100 - prev.width));
      newY = Math.max(0, Math.min(newY, 100 - prev.height));
      
      return { ...prev, x: newX, y: newY };
    });
  };

  const handleResize = (corner: 'tl' | 'tr' | 'bl' | 'br', e: PointerEvent) => {
    e.stopPropagation();
    if (!containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const initialCrop = { ...crop };

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaX = ((moveEvent.clientX - startX) / rect.width) * 100;
      const deltaY = ((moveEvent.clientY - startY) / rect.height) * 100;

      setCrop(prev => {
        let nX = initialCrop.x;
        let nY = initialCrop.y;
        let nW = initialCrop.width;
        let nH = initialCrop.height;

        if (corner === 'tl') {
          nX = Math.max(0, Math.min(initialCrop.x + deltaX, initialCrop.x + initialCrop.width - 10));
          nW = initialCrop.width - (nX - initialCrop.x);
          nY = Math.max(0, Math.min(initialCrop.y + deltaY, initialCrop.y + initialCrop.height - 10));
          nH = initialCrop.height - (nY - initialCrop.y);
        } else if (corner === 'tr') {
          nW = Math.max(10, Math.min(initialCrop.width + deltaX, 100 - initialCrop.x));
          nY = Math.max(0, Math.min(initialCrop.y + deltaY, initialCrop.y + initialCrop.height - 10));
          nH = initialCrop.height - (nY - initialCrop.y);
        } else if (corner === 'bl') {
          nX = Math.max(0, Math.min(initialCrop.x + deltaX, initialCrop.x + initialCrop.width - 10));
          nW = initialCrop.width - (nX - initialCrop.x);
          nH = Math.max(10, Math.min(initialCrop.height + deltaY, 100 - initialCrop.y));
        } else if (corner === 'br') {
          nW = Math.max(10, Math.min(initialCrop.width + deltaX, 100 - initialCrop.x));
          nH = Math.max(10, Math.min(initialCrop.height + deltaY, 100 - initialCrop.y));
        }

        // Apply aspect ratio lock if not free
        if (aspectMode === 'card') {
          const targetRatio = 1.6;
          if (corner === 'br' || corner === 'tr') {
             nH = nW / targetRatio;
          } else {
             nW = nH * targetRatio;
          }
        } else if (aspectMode === 'page') {
          const targetRatio = 1 / 1.4;
          if (corner === 'br' || corner === 'tr') {
            nH = nW / targetRatio;
          } else {
            nW = nH * targetRatio;
          }
        }

        // Boundary safety checks for aspect ratio adjustments
        if (nX + nW > 100) nW = 100 - nX;
        if (nY + nH > 100) nH = 100 - nY;

        return { x: nX, y: nY, width: nW, height: nH };
      });
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return (
    <div className="flex flex-col h-full bg-black text-white select-none">
      <div className="flex items-center justify-between p-4 bg-background/10 backdrop-blur-md border-b border-white/10 shrink-0 z-50">
        <Button variant="ghost" size="icon" onClick={onCancel}>
          <X className="h-6 w-6" />
        </Button>
        <div className="flex gap-1 bg-white/5 p-1 rounded-lg">
          <Button 
            variant={aspectMode === 'free' ? 'secondary' : 'ghost'} 
            size="sm" 
            onClick={() => setAspectMode('free')}
            className="h-8 px-3"
          >
            <Maximize2 className="h-4 w-4 mr-1" /> Free
          </Button>
          <Button 
            variant={aspectMode === 'card' ? 'secondary' : 'ghost'} 
            size="sm" 
            onClick={() => setAspectMode('card')}
            className="h-8 px-3"
          >
            <RectangleHorizontal className="h-4 w-4 mr-1" /> Card
          </Button>
          <Button 
            variant={aspectMode === 'page' ? 'secondary' : 'ghost'} 
            size="sm" 
            onClick={() => setAspectMode('page')}
            className="h-8 px-3"
          >
            <RectangleVertical className="h-4 w-4 mr-1" /> Page
          </Button>
        </div>
        <Button onClick={handleCrop} size="sm" className="bg-primary hover:bg-primary/90 px-4">
          <Check className="mr-1 h-4 w-4" /> Done
        </Button>
      </div>

      <div className="flex-1 relative overflow-hidden bg-slate-950 flex items-center justify-center p-4">
        <div ref={containerRef} className="relative inline-block">
          <img 
            ref={imageRef}
            src={imageSrc} 
            alt="To crop" 
            className="max-w-full max-h-[65vh] object-contain opacity-40 pointer-events-none"
            onDragStart={(e) => e.preventDefault()}
          />
          
          {/* Darkened Overlays (Outside the crop box) */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute bg-black/60 top-0 left-0 w-full" style={{ height: `${crop.y}%` }} />
            <div className="absolute bg-black/60 bottom-0 left-0 w-full" style={{ height: `${100 - crop.y - crop.height}%` }} />
            <div className="absolute bg-black/60 left-0" style={{ top: `${crop.y}%`, height: `${crop.height}%`, width: `${crop.x}%` }} />
            <div className="absolute bg-black/60 right-0" style={{ top: `${crop.y}%`, height: `${crop.height}%`, width: `${100 - crop.x - crop.width}%` }} />
          </div>

          {/* The Visual Crop Area */}
          <motion.div 
            drag
            dragMomentum={false}
            onDragStart={() => setIsDragging(true)}
            onDragEnd={() => setIsDragging(false)}
            onDrag={handleMove}
            style={{
              position: 'absolute',
              top: `${crop.y}%`,
              left: `${crop.x}%`,
              width: `${crop.width}%`,
              height: `${crop.height}%`,
              cursor: 'move',
              zIndex: 10
            }}
            className="border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
          >
            {/* Rule of Thirds Grid */}
            <div className={cn(
              "absolute inset-0 grid grid-cols-3 grid-rows-3 transition-opacity duration-200 pointer-events-none",
              isDragging ? "opacity-60" : "opacity-20"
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

            {/* Corner Resizers */}
            <div 
              onPointerDown={(e) => handleResize('tl', e as unknown as PointerEvent)}
              className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-white cursor-nw-resize z-20" 
            />
            <div 
              onPointerDown={(e) => handleResize('tr', e as unknown as PointerEvent)}
              className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-white cursor-ne-resize z-20" 
            />
            <div 
              onPointerDown={(e) => handleResize('bl', e as unknown as PointerEvent)}
              className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-white cursor-sw-resize z-20" 
            />
            <div 
              onPointerDown={(e) => handleResize('br', e as unknown as PointerEvent)}
              className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-white cursor-se-resize z-20" 
            />

            {/* Visual representation of current image in crop box */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <img 
                src={imageSrc} 
                alt="" 
                className="absolute"
                style={{
                  width: `${100 / (crop.width / 100)}%`,
                  height: `${100 / (crop.height / 100)}%`,
                  left: `${-crop.x * (100 / crop.width)}%`,
                  top: `${-crop.y * (100 / crop.height)}%`,
                  maxWidth: 'none',
                  maxHeight: 'none'
                }}
              />
            </div>
          </motion.div>
        </div>
      </div>

      <div className="p-6 bg-black/80 text-center text-xs text-slate-400 shrink-0">
        Drag the box to position. Pull corners to resize.
      </div>
    </div>
  );
}
