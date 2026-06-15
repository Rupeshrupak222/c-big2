"use client"

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { 
  Search, 
  Filter, 
  Plus, 
  BookOpen,
  Users,
  TrendingUp,
  Clock,
  Star,
  MoreHorizontal,
  Edit,
  Eye,
  Copy,
  Trash2,
  Play
} from 'lucide-react'
import { mockCourses } from '@/data/mock-data'
import { formatCurrency, formatNumber } from '@/lib/utils'
import Image from 'next/image'

import { getAuthRole } from '@/lib/auth'
import { TLCourses } from '@/components/tl'

export default function CoursesPage() {
  if (getAuthRole() === 'teamlead') return <TLCourses />
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  const filteredCourses = mockCourses.filter(course => {
    const matchesSearch = course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         course.description.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = categoryFilter === 'all' || course.category === categoryFilter
    return matchesSearch && matchesCategory
  })

  const categories = Array.from(new Set(mockCourses.map(course => course.category)))

  const stats = [
    { 
      title: 'Total Courses', 
      value: mockCourses.length.toString(),
      change: '0',
      icon: BookOpen,
      color: 'from-blue-500 to-indigo-600'
    },
    { 
      title: 'Active Enrollments', 
      value: formatNumber(mockCourses.reduce((sum, c) => sum + c.studentsEnrolled, 0)),
      change: '0',
      icon: Users,
      color: 'from-green-500 to-teal-600'
    },
    { 
      title: 'Total Revenue', 
      value: formatCurrency(mockCourses.reduce((sum, c) => sum + c.revenueGenerated, 0)),
      change: formatCurrency(0),
      icon: TrendingUp,
      color: 'from-purple-500 to-pink-600'
    },
    { 
      title: 'Avg. Course Rating', 
      value: '4.8',
      change: '0',
      icon: Star,
      color: 'from-yellow-500 to-orange-600'
    }
  ]

  return (
    <div className="p-6 space-y-6 min-h-screen">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Course Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">Create, manage, and track all your educational courses.</p>
        </div>
        <div className="flex items-center space-x-3">
          <Button variant="outline">
            <Filter className="h-4 w-4 mr-2" />
            Filter
          </Button>
          <Button className="bg-orange-500 hover:bg-orange-600 text-white">
            <Plus className="h-4 w-4 mr-2" />
            New Course
          </Button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 dark:bg-gray-800/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                      {stat.title}
                    </p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">
                      {stat.value}
                    </p>
                    <Badge variant="success" className="mt-2 text-xs">
                      {stat.change} this month
                    </Badge>
                  </div>
                  <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}>
                    <stat.icon className="h-6 w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Search and Filter */}
      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 dark:bg-gray-800/50 backdrop-blur-sm">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Search courses by title or description..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            
            <div className="flex flex-wrap gap-2">
              <Badge
                variant={categoryFilter === 'all' ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setCategoryFilter('all')}
              >
                All Categories
              </Badge>
              {categories.map((category) => (
                <Badge
                  key={category}
                  variant={categoryFilter === category ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => setCategoryFilter(category)}
                >
                  {category}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Course Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCourses.map((course, index) => (
          <motion.div
            key={course.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="group border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 dark:bg-gray-800 hover:shadow-2xl hover:shadow-purple-500/25 transition-all duration-300 overflow-hidden">
              {/* Course Thumbnail */}
              <div className="relative h-48 overflow-hidden">
                <Image
                  src={course.thumbnail || '/api/placeholder/400/200'}
                  alt={course.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                
                {/* Course Status */}
                <div className="absolute top-4 left-4">
                  <Badge 
                    variant={course.status === 'active' ? 'success' : 'secondary'}
                    className="capitalize"
                  >
                    {course.status}
                  </Badge>
                </div>

                {/* Action Menu */}
                <div className="absolute top-4 right-4">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 w-8 bg-white/20 backdrop-blur-sm hover:bg-white/30">
                        <MoreHorizontal className="h-4 w-4 text-white" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>
                        <Eye className="mr-2 h-4 w-4" />
                        View Details
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit Course
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Copy className="mr-2 h-4 w-4" />
                        Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-red-600">
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Play Button Overlay */}
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <Button size="lg" className="rounded-full h-16 w-16 bg-white/20 backdrop-blur-sm hover:bg-white/30">
                    <Play className="h-6 w-6 text-white ml-1" />
                  </Button>
                </div>
              </div>

              {/* Course Content */}
              <CardContent className="p-6">
                <div className="space-y-4">
                  {/* Course Title and Category */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="outline" className="text-xs">
                        {course.category}
                      </Badge>
                      <div className="flex items-center space-x-1">
                        <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                        <span className="text-sm font-medium">4.8</span>
                      </div>
                    </div>
                    
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2 group-hover:text-primary transition-colors">
                      {course.title}
                    </h3>
                    
                    <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                      {course.description}
                    </p>
                  </div>

                  {/* Course Meta */}
                  <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                    <div className="flex items-center space-x-1">
                      <Clock className="h-4 w-4" />
                      <span>{course.duration}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <Users className="h-4 w-4" />
                      <span>{course.studentsEnrolled} students</span>
                    </div>
                  </div>

                  {/* Instructor */}
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-gradient-to-br from-primary to-purple-600 rounded-full flex items-center justify-center">
                      <span className="text-xs text-white font-medium">
                        {course.instructor.charAt(0)}
                      </span>
                    </div>
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      {course.instructor}
                    </span>
                  </div>

                  {/* Price and Revenue */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                    <div>
                      <p className="text-2xl font-bold text-primary">
                        {formatCurrency(course.price)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Course Price
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-semibold text-green-600 dark:text-green-400">
                        {formatCurrency(course.revenueGenerated)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Total Revenue
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex space-x-2 pt-4">
                    <Button size="sm" className="flex-1">
                      <Edit className="h-4 w-4 mr-2" />
                      Edit
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1">
                      <Eye className="h-4 w-4 mr-2" />
                      View
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {filteredCourses.length === 0 && (
        <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 dark:bg-gray-800/50 backdrop-blur-sm">
          <CardContent className="text-center py-12">
            <BookOpen className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">
              No courses found matching your criteria
            </p>
            <Button className="mt-4">
              <Plus className="h-4 w-4 mr-2" />
              Create New Course
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
