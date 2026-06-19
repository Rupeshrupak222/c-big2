"use client"

import React from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Trophy, Medal, Award, Loader2 } from 'lucide-react'
import { formatCurrency, getInitials } from '@/lib/utils'
import type { TopSalesMember } from '@/lib/admin-api'

const performanceIcons = [Trophy, Medal, Award]
const performanceColors = ['from-yellow-400 to-orange-500', 'from-gray-400 to-gray-600', 'from-amber-500 to-yellow-600']

interface TopPerformersProps {
  performers?: TopSalesMember[]
  loading?: boolean
}

export function TopPerformers({ performers = [], loading = false }: TopPerformersProps) {
  const sorted = [...performers].sort((a, b) => b.revenue - a.revenue).slice(0, 5)
  const maxRevenue = Math.max(1, ...sorted.map(p => p.revenue))

  return (
    <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
      <CardHeader className="border-b border-gray-200 dark:border-gray-700">
        <CardTitle className="text-xl font-semibold flex items-center space-x-2">
          <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 shadow-lg">
            <Trophy className="h-4 w-4 text-white" />
          </div>
          <span>Top Sales Employees</span>
        </CardTitle>
      </CardHeader>

      <CardContent className="p-6">
        {loading ? (
          <div className="flex items-center justify-center py-8 gap-2 text-gray-400">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-sm">Loading…</span>
          </div>
        ) : sorted.length === 0 ? (
          <div className="rounded-xl bg-gray-50 p-8 text-center text-sm text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            No sales data yet
          </div>
        ) : (
          <div className="space-y-4">
            {sorted.map((performer, index) => {
              const Icon = performanceIcons[index] || Award
              const colorClass = performanceColors[index] || 'from-purple-500 to-pink-600'
              const progressPct = (performer.revenue / maxRevenue) * 100

              return (
                <motion.div
                  key={performer.salespersonId}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="group p-4 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-700 transition-all duration-300 border border-transparent hover:border-gray-200 dark:hover:border-gray-600 hover:shadow-md"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      <div className="relative">
                        <Avatar className="h-10 w-10 border-2 border-white shadow-md">
                          <AvatarFallback className="text-sm bg-orange-50 text-orange-700 font-bold">
                            {getInitials(performer.name)}
                          </AvatarFallback>
                        </Avatar>
                        {index < 3 && (
                          <div className={`absolute -top-1 -right-1 w-5 h-5 rounded-full bg-gradient-to-br ${colorClass} flex items-center justify-center shadow-lg`}>
                            <Icon className="h-2.5 w-2.5 text-white" />
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white group-hover:text-orange-600 transition-colors">
                          {performer.name}
                        </p>
                        <div className="flex items-center space-x-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {performer.teamName || 'No team'}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            {performer.salesCount} sales
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="font-bold text-gray-900 dark:text-white">
                        {formatCurrency(performer.revenue)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        #{index + 1} performer
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>Revenue share</span>
                      <span>{Math.round(progressPct)}%</span>
                    </div>
                    <Progress value={progressPct} className="h-2" />
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
