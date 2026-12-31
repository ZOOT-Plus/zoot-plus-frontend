import { FC, ReactNode } from 'react'

import { Link } from 'react-router-dom'

interface UserNameProps {
  className?: string
  userId: string
  children: ReactNode
}

export const UserName: FC<UserNameProps> = ({ className, userId, children }) => {
  return (
    <Link className={className} to={`/profile/${userId}`}>
      {children}
    </Link>
  )
}
