import React from 'react';

interface SkeletonBlockProps {
  className?: string;
}

export const SkeletonBlock: React.FC<SkeletonBlockProps> = ({ className = '' }) => (
  <div aria-hidden="true" className={`skeleton-shimmer rounded-md ${className}`} />
);

interface ProductCardSkeletonProps {
  variant: 'home' | 'catalogue';
}

export const ProductCardSkeleton: React.FC<ProductCardSkeletonProps> = ({ variant }) => {
  if (variant === 'home') {
    return (
      <article aria-hidden="true" className="flex flex-col overflow-hidden rounded-xl border border-[#dce9ff] bg-white shadow-sm">
        <div className="relative flex h-32 w-full items-center justify-center overflow-hidden bg-[#f8f9ff] p-2 sm:h-48">
          <SkeletonBlock className="h-full w-full rounded-lg" />
          <SkeletonBlock className="absolute left-3 top-3 h-5 w-16" />
          <SkeletonBlock className="absolute bottom-3 right-3 h-5 w-24 rounded-full" />
        </div>
        <div className="flex flex-1 flex-col justify-between gap-3 p-3 sm:p-4">
          <div>
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="mt-2 h-4 w-4/5" />
            <SkeletonBlock className="mt-2 h-3 w-full" />
            <SkeletonBlock className="mt-1 h-3 w-3/4" />
          </div>
          <div className="flex flex-col gap-2 border-t border-[#eff4ff] pt-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <SkeletonBlock className="h-2.5 w-16" />
              <SkeletonBlock className="h-5 w-20" />
            </div>
            <SkeletonBlock className="h-8 w-full rounded-lg sm:w-24" />
          </div>
        </div>
      </article>
    );
  }

  return (
    <article aria-hidden="true" className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#dce9ff] bg-white shadow-sm">
      <div className="flex flex-col gap-2 p-4">
        <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-[#dce9ff] bg-[#eff4ff] p-2">
          <SkeletonBlock className="h-full w-full" />
          <SkeletonBlock className="absolute left-2 top-2 h-5 w-20" />
          <SkeletonBlock className="absolute bottom-2 right-2 h-5 w-24" />
        </div>
        <div className="mt-1 flex flex-col gap-1">
          <SkeletonBlock className="h-3 w-24" />
          <SkeletonBlock className="mt-0.5 h-4 w-4/5" />
          <SkeletonBlock className="h-4 w-3/5" />
        </div>
      </div>
      <div className="flex flex-col gap-2.5 px-4 pb-4">
        <div className="flex items-baseline justify-between border-t border-[#eff4ff] pt-2">
          <SkeletonBlock className="h-6 w-20" />
          <SkeletonBlock className="h-5 w-16" />
        </div>
        <SkeletonBlock className="h-9 w-full rounded-lg" />
      </div>
    </article>
  );
};

interface CategoryCardSkeletonProps {
  variant?: 'directory' | 'admin';
}

export const CategoryCardSkeleton: React.FC<CategoryCardSkeletonProps> = ({ variant = 'directory' }) => {
  if (variant === 'admin') {
    return (
      <div aria-hidden="true" className="flex items-center gap-3 rounded-xl border border-[#dce9ff] bg-white p-3 shadow-sm">
        <SkeletonBlock className="h-16 w-16 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <SkeletonBlock className="h-4 w-3/4" />
          <SkeletonBlock className="mt-2 h-3 w-1/2" />
          <div className="mt-3 flex gap-3">
            <SkeletonBlock className="h-3 w-8" />
            <SkeletonBlock className="h-3 w-10" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <article aria-hidden="true" className="overflow-hidden rounded-xl border border-[#dce9ff] bg-white shadow-sm">
      <SkeletonBlock className="h-40 w-full rounded-none" />
      <div className="p-4">
        <SkeletonBlock className="h-4 w-2/3" />
        <SkeletonBlock className="mt-2 h-3 w-full" />
        <SkeletonBlock className="mt-1 h-3 w-4/5" />
        <SkeletonBlock className="mt-4 h-3 w-32" />
      </div>
    </article>
  );
};

interface ServiceCardSkeletonProps {
  variant: 'home' | 'catalogue' | 'admin';
}

export const ServiceCardSkeleton: React.FC<ServiceCardSkeletonProps> = ({ variant }) => {
  if (variant === 'home') {
    return (
      <article aria-hidden="true" className="flex flex-col justify-between gap-4 rounded-xl border border-[#dce9ff] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2.5">
          <SkeletonBlock className="h-11 w-11 rounded-lg" />
          <SkeletonBlock className="h-4 w-3/4" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-3 w-4/5" />
        </div>
        <div className="flex flex-col gap-2 border-t border-[#eff4ff] pt-2">
          <SkeletonBlock className="h-9 w-full rounded-lg" />
          <SkeletonBlock className="h-9 w-full rounded-lg" />
        </div>
      </article>
    );
  }

  if (variant === 'admin') {
    return (
      <article aria-hidden="true" className="flex flex-col justify-between gap-3 rounded-xl border border-[#dce9ff] bg-white p-4 shadow-sm">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <SkeletonBlock className="h-4 w-28" />
            <SkeletonBlock className="h-5 w-5 rounded-full" />
          </div>
          <SkeletonBlock className="h-4 w-3/4" />
          <SkeletonBlock className="mt-2 h-3 w-full" />
          <SkeletonBlock className="mt-1 h-3 w-4/5" />
          <div className="mt-3 flex items-center gap-3">
            <SkeletonBlock className="h-14 w-20 rounded-md" />
            <SkeletonBlock className="h-7 w-14 rounded" />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-[#dce9ff] bg-[#eff4ff] p-3">
          <SkeletonBlock className="h-6 w-24" />
          <SkeletonBlock className="h-4 w-20" />
        </div>
      </article>
    );
  }

  return (
    <article aria-hidden="true" className="flex flex-col overflow-hidden rounded-2xl border border-[#dce9ff] bg-white shadow-sm">
      <SkeletonBlock className="h-48 w-full rounded-none" />
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="flex flex-col gap-2">
          <SkeletonBlock className="h-4 w-3/4" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-3 w-5/6" />
        </div>
        <div className="flex gap-1.5">
          <SkeletonBlock className="h-5 w-14 rounded" />
          <SkeletonBlock className="h-5 w-20 rounded" />
          <SkeletonBlock className="h-5 w-16 rounded" />
        </div>
        <div className="flex flex-col gap-2 rounded-xl border border-[#dce9ff] bg-[#eff4ff] p-3.5">
          <SkeletonBlock className="h-5 w-full" />
          <SkeletonBlock className="h-3 w-4/5" />
        </div>
        <SkeletonBlock className="h-10 w-full rounded-lg" />
      </div>
    </article>
  );
};
