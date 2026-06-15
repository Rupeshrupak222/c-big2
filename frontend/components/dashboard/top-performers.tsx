"use client"

import React from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Trophy, Medal, Award, TrendingUp } from 'lucide-react'
import { mockTeamLeads } from '@/data/mock-data'
import { formatCurrency, formatPercent, getInitials } from '@/lib/utils'

const performanceIcons = [Trophy, Medal, Award]
const performanceColors = ['from-yellow-400 to-orange-500', 'from-gray-400 to-gray-600', 'from-amber-500 to-yellow-600']

export function TopPerformers() {
  const sortedPerformers = [...mockTeamLeads]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)

  return (
    <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 dark:bg-gray-800/50 backdrop-blur-sm">
      <CardHeader className="border-b border-gray-200 dark:border-gray-700">
        <CardTitle className="text-xl font-semibold flex items-center space-x-2">
          <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 shadow-lg">
            <Trophy className="h-4 w-4 text-white" />
          </div>
          <span>Top Sales Employees</span>
        </CardTitle>
      </CardHeader>

      <CardContent className="p-6">
        {sortedPerformers.length === 0 && (
          <div className="rounded-xl bg-gray-50 p-8 text-center text-sm text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            No sales employees found
          </div>
        )}
        <div className="space-y-4">
          {sortedPerformers.map((performer, index) => {
            const Icon = performanceIcons[index] || Award
            const colorClass = performanceColors[index] || 'from-purple-500 to-pink-600'
            const maxRevenue = Math.max(...sortedPerformers.map(p => p.revenue))
            const progressPercentage = (performer.revenue / maxRevenue) * 100

            return (
              <motion.div
                key={performer.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="group p-4 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-700 transition-all duration-300 border border-transparent hover:border-gray-200 dark:hover:border-gray-600 hover:shadow-md"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <Avatar className="h-10 w-10 border-2 border-white shadow-md">
                        <AvatarImage src={performer.avatar} alt={performer.name} />
                        <AvatarFallback className="text-sm bg-primary/10 text-primary font-medium">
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
                      <p className="font-semibold text-gray-900 dark:text-white group-hover:text-primary transition-colors">
                        {performer.name}
                      </p>
                      <div className="flex items-center space-x-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          Team: {performer.teamSize}
                        </Badge>
                        <Badge variant={performer.conversionRate > 25 ? "success" : "warning"} className="text-xs">
                          {formatPercent(performer.conversionRate)}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="font-bold text-gray-900 dark:text-white">
                      {formatCurrency(performer.revenue)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {performer.performance.salesThisMonth} sold products
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                    <span>Performance</span>
                    <span>{Math.round(progressPercentage)}%</span>
                  </div>
                  <Progress 
                    value={progressPercentage} 
                    className="h-2" 
                  />
                </div>

                <div className="flex items-center justify-between mt-3 text-xs">
                  <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-1">
                      <TrendingUp className="h-3 w-3 text-green-500" />
                      <span className="text-gray-600 dark:text-gray-400">
                        {performer.performance.targetsAchieved}% targets
                      </span>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    #{index + 1}
                  </Badge>
                </div>
              </motion.div>
            )
          })}
        </div>

        <div className="mt-6 p-4 bg-gradient-to-r from-primary/5 to-purple-600/5 rounded-xl border border-primary/10">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gradient-to-br from-primary to-purple-600 rounded-lg">
              <Trophy className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Team Performance
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-400">
                Monthly revenue target: {formatCurrency(0)}
              </p>
            </div>
          </div>
          
          <div className="mt-3">
            <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400 mb-1">
              <span>Progress</span>
              <span>0%</span>
            </div>
            <Progress value={0} className="h-2" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
