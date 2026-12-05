import { memo, useEffect, useState } from 'react';
import type { UserProfile } from '../types';

interface UserAvatarProps {
  user: Pick<UserProfile, 'name' | 'initial' | 'avatarBg' | 'avatarUrl'>;
  className?: string;
  textClassName?: string;
}

export const UserAvatar = memo(function UserAvatar({
  user,
  className = 'w-9 h-9',
  textClassName = 'text-sm text-white font-semibold'
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [user.avatarUrl]);

  const showImage = Boolean(user.avatarUrl && !imgFailed);

  return (
    <div
      className={`rounded-full bg-gradient-to-br ${user.avatarBg} overflow-hidden flex items-center justify-center shrink-0 ${className}`}
    >
      {showImage ? (
        <img
          src={user.avatarUrl!}
          alt={user.name}
          decoding="async"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className={textClassName}>{user.initial}</span>
      )}
    </div>
  );
});
